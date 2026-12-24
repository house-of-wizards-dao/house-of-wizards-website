// Keeps King of the Mountain moving: closes sign-up, shuffles the
// bracket, starts each round and settles its fights as each becomes due.
// The owner or keeper can act on time. Anyone may act after the grace period. It
// never touches the oracle, which answers on its own.
//
//   pnpm mountain:keeper            # keep running, checking every minute
//   pnpm mountain:keeper --once     # do whatever is due now, then exit
//   pnpm mountain:keeper --for 300  # keep running for 300 minutes, then exit
//
// Mainnet needs MUSCLE_MOUNTAIN_ADDRESS, MM_KEEPER_RPC_URL and
// MM_KEEPER_PRIVATE_KEY (a dedicated wallet holding only a little ETH for
// gas). With MM_KEEPER_LOCAL=1 it drives the local demo chain instead.
import { appendFileSync } from "node:fs";
import {
  BaseError,
  createPublicClient,
  createWalletClient,
  getAddress,
  http,
  isAddress,
  isHex,
  parseAbi,
  type Account,
  type Address,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { foundry, mainnet } from "viem/chains";
import { muscleMountainAbi } from "../src/lib/muscle-mountain/abi";
import {
  afterCheck,
  nextKeeperStep,
  oracleIsSlow,
  SEASON_STATUS,
  subscriptionProblem,
  type KeeperSeason,
  type KeeperStep,
} from "../src/lib/muscle-mountain/keeper";
import {
  loadLocalDeployment,
  LOCAL_MOUNTAIN_RPC,
} from "../src/lib/muscle-mountain/local";

const ONCE = process.argv.includes("--once");
const readRunMinutes = () => {
  const at = process.argv.indexOf("--for");
  if (at === -1) return null;
  const minutes = Number(process.argv[at + 1]);
  if (!(minutes > 0)) throw new Error("--for needs a number of minutes.");
  return minutes;
};
const RUN_MINUTES = readRunMinutes();
const LOCAL = process.env.MM_KEEPER_LOCAL === "1";
const POLL_MS = Number(process.env.MM_KEEPER_POLL_MS ?? 60_000);
// Fights settled per transaction. Each loss can burn or jail a Warrior, so
// keep this well inside a block's gas.
const RESOLVE_BATCH = BigInt(process.env.MM_KEEPER_RESOLVE_BATCH ?? 40);
// Bracket shuffle steps per transaction.
const SEED_BATCH = BigInt(process.env.MM_KEEPER_SEED_BATCH ?? 200);
// A cap on transactions per check, so a bug can't drain the gas wallet.
const MAX_TX_PER_CHECK = 60;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const log = (message: string) =>
  console.log(`${new Date().toISOString()} ${message}`);
// Something a person must fix. A run on GitHub fails, so GitHub reports it,
// but only after making every move that is due.
let alarmed = false;
const alarm = (message: string) => {
  console.error(`::error::${message}`);
  alarmed = true;
  if (ONCE) process.exitCode = 1;
};
// Tells the GitHub workflow not to start another run.
const reportOver = () => {
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT, "over=true\n");
};

type Setup = {
  mountain: Address;
  rpc: string;
  chain: typeof mainnet | typeof foundry;
  account: Account | Address;
};

const setup = async (): Promise<Setup> => {
  if (LOCAL) {
    const { mountain } = await loadLocalDeployment();
    const probe = createWalletClient({
      chain: foundry,
      transport: http(LOCAL_MOUNTAIN_RPC),
    });
    // Anvil's unlocked test accounts; the second plays the keeper.
    const keeper = (await probe.getAddresses())[1];
    if (!keeper) throw new Error("The local chain has no unlocked accounts.");
    return {
      mountain: getAddress(mountain),
      rpc: LOCAL_MOUNTAIN_RPC,
      chain: foundry,
      account: getAddress(keeper),
    };
  }
  const mountain = process.env.MUSCLE_MOUNTAIN_ADDRESS ?? "";
  const rpc = process.env.MM_KEEPER_RPC_URL ?? "";
  const key = process.env.MM_KEEPER_PRIVATE_KEY ?? "";
  if (!isAddress(mountain))
    throw new Error("Set MUSCLE_MOUNTAIN_ADDRESS to the tournament contract.");
  if (!rpc) throw new Error("Set MM_KEEPER_RPC_URL to a mainnet RPC URL.");
  if (!isHex(key) || key.length !== 66)
    throw new Error("Set MM_KEEPER_PRIVATE_KEY to the keeper wallet's key.");
  return {
    mountain: getAddress(mountain),
    rpc,
    chain: mainnet,
    account: privateKeyToAccount(key),
  };
};

const main = async () => {
  const { mountain, rpc, chain, account } = await setup();
  const reader = createPublicClient({ chain, transport: http(rpc) });
  const writer = createWalletClient({ chain, transport: http(rpc), account });
  const contract = { address: mountain, abi: muscleMountainAbi } as const;
  log(
    `Keeping the mountain at ${mountain} on ${chain.name} as ${
      typeof account === "string" ? account : account.address
    }.`,
  );

  const self = getAddress(
    typeof account === "string" ? account : account.address,
  );
  const [keeper, owner] = await Promise.all([
    reader.readContract({ ...contract, functionName: "keeper" }),
    reader.readContract({ ...contract, functionName: "owner" }),
  ]);
  if (getAddress(keeper) !== self && getAddress(owner) !== self)
    log(
      `Warning: ${self} is not the contract's keeper (${keeper}) or owner, so it can only make moves that are a day overdue.`,
    );

  const readSeason = async (): Promise<KeeperSeason | null> => {
    const seasonId = await reader.readContract({
      ...contract,
      functionName: "currentSeason",
    });
    if (seasonId === 0n) return null;
    const season = await reader.readContract({
      ...contract,
      functionName: "getSeason",
      args: [seasonId],
    });
    return {
      status: SEASON_STATUS[season.status] ?? "aborted",
      signupEnd: BigInt(season.signupEnd),
      nextRoundAt: BigInt(season.nextRoundAt),
      requestId: season.requestId,
      randomnessReady: season.randomnessReady,
      requestedAt: BigInt(season.requestedAt),
    };
  };

  const send = async (step: Exclude<KeeperStep, { kind: "wait" | "done" }>) => {
    const hash = await (async () => {
      switch (step.kind) {
        case "closeSignup": {
          const { request } = await reader.simulateContract({
            ...contract,
            account,
            functionName: "closeSignup",
          });
          return writer.writeContract(request);
        }
        case "startRound": {
          const { request } = await reader.simulateContract({
            ...contract,
            account,
            functionName: "startRound",
          });
          return writer.writeContract(request);
        }
        case "seedBracket": {
          const { request } = await reader.simulateContract({
            ...contract,
            account,
            functionName: "seedBracket",
            args: [SEED_BATCH],
          });
          return writer.writeContract(request);
        }
        case "resolveMatches": {
          const { request } = await reader.simulateContract({
            ...contract,
            account,
            functionName: "resolveMatches",
            args: [RESOLVE_BATCH],
          });
          return writer.writeContract(request);
        }
      }
    })();
    const receipt = await reader.waitForTransactionReceipt({
      hash,
      timeout: 600_000,
    });
    if (receipt.status !== "success")
      throw new Error(`${step.kind} reverted in ${hash}`);
    log(`${step.kind} done (${hash}, gas ${receipt.gasUsed}).`);
  };

  // A shutdown changes what happens to future prisoners, but must never
  // prevent a move. Surface it in both local logs and scheduled runs.
  const monitorPrison = async () => {
    try {
      const address = await reader.readContract({
        ...contract,
        functionName: "prison",
      });
      const closed = await reader.readContract({
        address,
        abi: parseAbi(["function closed() view returns (bool)"]),
        functionName: "closed",
      });
      if (closed)
        console.warn(
          "::warning::Forgotten Prison closed. Refused Warriors will be claimable.",
        );
    } catch {
      console.warn(
        "::warning::Could not verify Forgotten Prison status. Check the auction.",
      );
    }
  };

  // An unanswered request ends the event, so check the oracle can be paid
  // before one is made. The demo chain's oracle has no subscription.
  const monitorOracle = async () => {
    if (LOCAL) return;
    try {
      const [coordinator, id] = await Promise.all([
        reader.readContract({ ...contract, functionName: "coordinator" }),
        reader.readContract({ ...contract, functionName: "subscriptionId" }),
      ]);
      const [, nativeBalance, , , consumers] = await reader.readContract({
        address: coordinator,
        abi: parseAbi([
          "function getSubscription(uint256 subId) view returns (uint96 balance, uint96 nativeBalance, uint64 reqCount, address owner, address[] consumers)",
        ]),
        functionName: "getSubscription",
        args: [id],
      });
      const problem = subscriptionProblem(
        { nativeBalance, consumers },
        mountain,
      );
      if (problem) alarm(problem);
    } catch {
      console.warn("::warning::Could not read the Chainlink subscription.");
    }
  };

  // Do everything due now. Returns how long to sleep before looking again.
  const check = async (): Promise<number | "done"> => {
    for (let sent = 0; sent < MAX_TX_PER_CHECK; sent++) {
      const season = await readSeason();
      if (!season) {
        log("No event is scheduled yet.");
        return POLL_MS;
      }
      if (sent === 0 && season.status === "running") await monitorPrison();
      if (
        sent === 0 &&
        (season.status === "signup" ||
          season.status === "seeding" ||
          season.status === "running")
      )
        await monitorOracle();
      const now = (await reader.getBlock()).timestamp;
      if (oracleIsSlow(season, now))
        alarm(
          "The oracle has not answered for over an hour. Check the Chainlink subscription has funds.",
        );
      const step = nextKeeperStep(season, now);
      if (step.kind === "done") {
        log(step.reason);
        return "done";
      }
      if (step.kind === "wait") {
        // Look again at the due time if it's sooner than the next poll.
        const due =
          step.until === null ? POLL_MS : Number(step.until - now) * 1000;
        if (sent === 0) log(step.reason);
        return Math.max(1000, Math.min(POLL_MS, due));
      }
      await send(step);
    }
    log(`Sent ${MAX_TX_PER_CHECK} transactions this check; pausing.`);
    return POLL_MS;
  };

  const endsAt =
    RUN_MINUTES === null ? null : Date.now() + RUN_MINUTES * 60_000;
  let failedChecks = 0;
  for (;;) {
    let next: number | "done";
    try {
      next = await check();
      failedChecks = 0;
    } catch (error) {
      // A failed call is left for the next check: every step is re-read from
      // the chain, so retrying never doubles anything up.
      log(
        `Check failed: ${error instanceof BaseError ? error.shortMessage : String(error)}`,
      );
      if (ONCE) process.exit(1);
      failedChecks++;
      next = POLL_MS;
    }
    if (next === "done") return reportOver();
    if (ONCE) return;
    switch (afterCheck({ endsAt, alarmed, failedChecks }, Date.now())) {
      case "fail":
        log("Stopping early so GitHub reports the problem above.");
        process.exitCode = 1;
        return;
      case "finish":
        log(`Finished after ${RUN_MINUTES} minutes.`);
        return;
      case "continue":
        await sleep(next);
    }
  }
};

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
