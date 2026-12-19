import "server-only";
import { getAddress, parseAbiItem, type Address } from "viem";
import { fetchNFTsForWallets } from "@/lib/opensea-nfts";
import { clientFor, findTarget, warrior, type Target } from "./live";
import type { MountainWarrior } from "./warriors";

const ownerOfAbi = [
  {
    type: "function",
    name: "ownerOf",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ name: "", type: "address" }],
  },
] as const;

const transfer = parseAbiItem(
  "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)",
);

// Warriors the wallet may have been sent. On the local demo chain the mock
// collection's transfer log is small enough to read whole; on mainnet the
// marketplace index answers, and may be a few minutes stale.
const candidates = async (
  target: Target,
  warriors: Address,
  owner: Address,
): Promise<bigint[]> => {
  if (target.source === "local") {
    const logs = await clientFor(target).getLogs({
      address: warriors,
      event: transfer,
      args: { to: owner },
      fromBlock: 0n,
    });
    return [
      ...new Set(
        logs.flatMap((log) =>
          log.args.tokenId === undefined ? [] : [log.args.tokenId],
        ),
      ),
    ];
  }
  const byWallet = await fetchNFTsForWallets([owner]);
  const nfts =
    byWallet.get(owner.toLowerCase())?.get(warriors.toLowerCase()) ?? [];
  return nfts.flatMap((nft) =>
    /^\d+$/.test(nft.identifier) ? [BigInt(nft.identifier)] : [],
  );
};

// The wallet's Warriors that it still holds right now, checked on-chain so a
// stale index never offers a Warrior it already sold or entered.
export const readWalletWarriors = async (
  owner: Address,
  tokenId?: bigint,
): Promise<MountainWarrior[] | null> => {
  const target = await findTarget();
  if (!target) return null;
  const client = clientFor(target);
  const warriors = getAddress(
    await client.readContract({
      address: target.address,
      abi: [
        {
          type: "function",
          name: "warriors",
          stateMutability: "view",
          inputs: [],
          outputs: [{ name: "", type: "address" }],
        },
      ] as const,
      functionName: "warriors",
    }),
  );
  const ids =
    tokenId === undefined
      ? await candidates(target, warriors, owner)
      : [tokenId];
  const holders = await Promise.all(
    ids.map((tokenId) =>
      client
        .readContract({
          address: warriors,
          abi: ownerOfAbi,
          functionName: "ownerOf",
          args: [tokenId],
        })
        .catch(() => null),
    ),
  );
  return ids
    .filter((_, index) => holders[index] === owner)
    .sort((a, b) => (a < b ? -1 : 1))
    .map(warrior);
};
