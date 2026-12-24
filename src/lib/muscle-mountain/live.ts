import "server-only";
import { signatureFor } from "./signatures";
import {
  createPublicClient,
  getAddress,
  http,
  isAddress,
  type Address,
} from "viem";
import { foundry, mainnet } from "viem/chains";
import { muscleMountainConfig } from "@/config/muscle-mountain";
import { warriorsWithTraitsMap } from "@/data/warriorsWithTraitsMap";
import { getLocalCharacterImageUrl } from "@/lib/character-image";
import { muscleMountainAbi } from "./abi";
import { LOCAL_MOUNTAIN_CHAIN_ID, LOCAL_MOUNTAIN_RPC } from "./local";
import type { LiveEntrantStatus, LiveSnapshot, LiveStatus } from "./live-types";

const PAGE = 500n;

// Contract enum order: SeasonStatus and EntrantStatus in MuscleMountain.sol.
const seasonStatus: readonly LiveStatus[] = [
  "unscheduled",
  "signup",
  "seeding",
  "running",
  "finished",
  "aborted",
];
const entrantStatus: readonly LiveEntrantStatus[] = [
  "entered",
  "entered",
  "freed",
  "fallen",
  "champion",
  "returned",
  "imprisoned",
];

export type Target = { address: Address; source: "local" | "mainnet" };

export const findTarget = async (): Promise<Target | null> => {
  if (
    process.env.NODE_ENV === "development" &&
    process.env.MUSCLE_MOUNTAIN_LOCAL_ENABLED === "1"
  ) {
    try {
      const { loadLocalDeployment } = await import("./local");
      const { mountain } = await loadLocalDeployment();
      return { address: getAddress(mountain), source: "local" };
    } catch {
      return null;
    }
  }
  const { address } = muscleMountainConfig;
  return address && isAddress(address)
    ? { address: getAddress(address), source: "mainnet" }
    : null;
};

export const clientFor = (target: Target) =>
  createPublicClient({
    chain: target.source === "local" ? foundry : mainnet,
    transport: http(
      target.source === "local"
        ? LOCAL_MOUNTAIN_RPC
        : process.env.NEXT_PUBLIC_RPC_URL,
      { timeout: 15_000, retryCount: 1 },
    ),
    cacheTime: 0,
  });

export const warrior = (tokenId: bigint) => {
  const id = tokenId.toString();
  return {
    tokenId: id,
    signature: signatureFor(id),
    name: warriorsWithTraitsMap[id]?.name ?? `Warrior #${id}`,
    imageUrl: getLocalCharacterImageUrl("warriors", id),
  };
};

export const readLiveSnapshot = async (
  requestedSeason?: number,
  blockTag: "latest" | "finalized" = "latest",
): Promise<LiveSnapshot> => {
  const target = await findTarget();
  if (!target) return { status: "unscheduled", source: "none" };
  const client = clientFor(target);
  // Keep the cursor, entrant statuses and random words on the same block.
  const block = await client.getBlock({ blockTag });
  const contract = {
    address: target.address,
    abi: muscleMountainAbi,
    blockNumber: block.number,
  } as const;
  const current = await client.readContract({
    ...contract,
    functionName: "currentSeason",
  });
  if (requestedSeason && requestedSeason > current)
    throw new RangeError("Unknown season");
  const seasonId = requestedSeason ? BigInt(requestedSeason) : current;
  if (seasonId === 0n) return { status: "unscheduled", source: target.source };

  const [season, count, warriors] = await Promise.all([
    client.readContract({
      ...contract,
      functionName: "getSeason",
      args: [seasonId],
    }),
    client.readContract({
      ...contract,
      functionName: "entrantCount",
      args: [seasonId],
    }),
    client.readContract({ ...contract, functionName: "warriors" }),
  ]);
  const pages = await Promise.all(
    Array.from({ length: Number((count + PAGE - 1n) / PAGE) }, (_, index) =>
      client.readContract({
        ...contract,
        functionName: "entrantsPage",
        args: [seasonId, BigInt(index) * PAGE, PAGE],
      }),
    ),
  );
  const status = seasonStatus[season.status] ?? "aborted";
  if (status === "unscheduled") return { status, source: target.source };

  // Step zero seeds the bracket; step r is round r. Only steps whose randomness
  // has been delivered are read.
  const bracketDrawn = season.round > 0;
  const knownRounds =
    status === "finished"
      ? season.totalRounds
      : bracketDrawn
        ? season.round - (season.randomnessReady ? 0 : 1)
        : 0;
  const words = bracketDrawn
    ? await Promise.all(
        Array.from({ length: knownRounds + 1 }, (_, step) =>
          client.readContract({
            ...contract,
            functionName: "roundWord",
            args: [seasonId, BigInt(step)],
          }),
        ),
      )
    : [];

  return {
    status,
    source: target.source,
    contract: {
      chainId: target.source === "local" ? LOCAL_MOUNTAIN_CHAIN_ID : 1,
      mountain: target.address,
      warriors: getAddress(warriors),
    },
    chainTime: Number(block.timestamp),
    seasonId: Number(seasonId),
    signupStart: Number(season.config.signupStart),
    signupEnd: Number(season.signupEnd),
    nextRoundAt: Number(season.nextRoundAt),
    minEntrants: season.config.minEntrants,
    odds: {
      death: season.config.deathBps,
      prison: season.config.prisonBps,
    },
    round: season.round,
    totalRounds: season.totalRounds,
    bracketSize: season.bracketSize,
    byes: season.byes,
    cursor: season.cursor,
    randomnessReady: season.randomnessReady,
    fallen: season.fallen,
    imprisoned: season.imprisoned,
    entrants: pages.flat().map((entrant) => ({
      ...warrior(entrant.tokenId),
      owner: entrant.owner.toLowerCase(),
      status: entrantStatus[entrant.status] ?? "entered",
      roundOut: entrant.roundOut,
    })),
    seedWord: bracketDrawn ? words[0].toString() : null,
    roundWords: words.slice(1).map(String),
  };
};
