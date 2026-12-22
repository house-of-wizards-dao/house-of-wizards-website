// Plays a whole King of the Mountain event on a local Anvil chain, slowly, so the
// live bracket page has something to watch. Development only: nothing here
// touches mainnet. Run `forge build` in contracts/muscle-mountain first.
//
//   pnpm mountain:demo            # 48 Warriors, a step every 4 seconds
//   MM_FIELD=200 MM_STEP_MS=2000 pnpm mountain:demo
//   MM_KEEPER=1 pnpm mountain:demo  # only sign up and answer the oracle;
//                                   # `MM_KEEPER_LOCAL=1 pnpm mountain:keeper`
//                                   # does the rest
import { spawn, type ChildProcess } from "node:child_process";
import { readFile } from "node:fs/promises";
import {
  createTestClient,
  http,
  publicActions,
  walletActions,
  type Abi,
  type Address,
  type Hex,
} from "viem";
import { foundry } from "viem/chains";
import { muscleMountainAbi } from "../src/lib/muscle-mountain/abi";
import {
  LOCAL_MOUNTAIN_RPC,
  saveLocalDeployment,
} from "../src/lib/muscle-mountain/local";

const FIELD = Number(process.env.MM_FIELD ?? 48);
// The contract runs with no fewer than 32 Warriors.
if (!(FIELD >= 32)) throw new Error("MM_FIELD must be at least 32.");
const STEP_MS = Number(process.env.MM_STEP_MS ?? 4000);
const BATCH = Number(process.env.MM_BATCH ?? 6);
const ROUND_INTERVAL = 3600n;
// Leave closing sign-up, seeding and rounds to the keeper script.
const KEEPER = process.env.MM_KEEPER === "1";
const WARRIOR_SUPPLY = 16_000;

const client = createTestClient({
  mode: "anvil",
  chain: foundry,
  transport: http(LOCAL_MOUNTAIN_RPC),
  pollingInterval: 100,
})
  .extend(publicActions)
  .extend(walletActions);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const children: ChildProcess[] = [];
const stop = () => children.forEach((child) => child.kill("SIGTERM"));
process.on("SIGINT", () => {
  stop();
  process.exit(130);
});

const nodeIsUp = async () => {
  try {
    await client.getChainId();
    return true;
  } catch {
    return false;
  }
};

const startAnvil = async () => {
  if (await nodeIsUp()) {
    // Never reset a node someone else started; the demo deploys fresh contracts.
    console.log(`Using the node already on ${LOCAL_MOUNTAIN_RPC}.`);
    return;
  }
  const anvil = spawn(
    "anvil",
    ["--host", "127.0.0.1", "--port", "8546", "--silent"],
    { stdio: "inherit" },
  );
  children.push(anvil);
  for (let i = 0; i < 30; i++) {
    if (await nodeIsUp()) return;
    await sleep(500);
  }
  throw new Error("Anvil did not start on port 8546.");
};

type Artifact = { abi: Abi; bytecode: { object: Hex } };
const artifact = async (file: string, name: string): Promise<Artifact> =>
  JSON.parse(
    await readFile(
      new URL(
        `../contracts/muscle-mountain/out/${file}/${name}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  ) as Artifact;

const mined = async (hash: Hex) => {
  const receipt = await client.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`Reverted: ${hash}`);
  return receipt;
};

const deploy = async (
  owner: Address,
  file: string,
  name: string,
  args: unknown[] = [],
) => {
  const { abi, bytecode } = await artifact(file, name);
  const receipt = await mined(
    await client.deployContract({
      abi,
      bytecode: bytecode.object,
      args,
      account: owner,
    }),
  );
  if (!receipt.contractAddress) throw new Error(`${name} did not deploy.`);
  return { address: receipt.contractAddress, abi };
};

// A distinct random set of real Warrior IDs, so names and portraits load.
const pickWarriors = (count: number) => {
  const ids = new Set<bigint>();
  while (ids.size < count)
    ids.add(BigInt(Math.floor(Math.random() * WARRIOR_SUPPLY)));
  return [...ids];
};

const randomWord = () =>
  BigInt(
    `0x${Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("")}`,
  );

const main = async () => {
  await startAnvil();
  const [owner, ...players] = await client.getAddresses();
  const warriors = await deploy(owner, "MockERC721.sol", "MockERC721");
  const vrf = await deploy(
    owner,
    "MockVRFCoordinator.sol",
    "MockVRFCoordinator",
  );
  const prison = await deploy(owner, "MockPrison.sol", "MockPrison");
  const mountain = await deploy(owner, "MuscleMountain.sol", "MuscleMountain", [
    owner,
    warriors.address,
    prison.address,
    {
      coordinator: vrf.address,
      subscriptionId: 1n,
      keyHash: `0x${"11".repeat(32)}`,
      callbackGasLimit: 500_000,
      requestConfirmations: 3,
      nativePayment: true,
    },
  ]);
  await saveLocalDeployment({
    mountain: mountain.address,
    warriors: warriors.address,
    coordinator: vrf.address,
    prison: prison.address,
  });
  console.log(
    `Tournament at ${mountain.address}. Open /magic/muscle-mountain/live`,
  );

  const write = async (functionName: string, args: unknown[] = []) =>
    mined(
      await client.writeContract({
        address: mountain.address,
        abi: muscleMountainAbi,
        // The demo drives a handful of known functions; viem checks the names.
        functionName: functionName as "startRound",
        args: args as [],
        account: owner,
      }),
    );
  const season = () =>
    client.readContract({
      address: mountain.address,
      abi: muscleMountainAbi,
      functionName: "getSeason",
      args: [1n],
    });
  const fulfill = async () => {
    const { requestId } = await season();
    await mined(
      await client.writeContract({
        address: vrf.address,
        abi: vrf.abi,
        functionName: "fulfill",
        args: [mountain.address, requestId, randomWord()],
        account: owner,
      }),
    );
  };

  // The second unlocked account is the keeper, as in `MM_KEEPER_LOCAL=1 pnpm mountain:keeper`.
  const keeper = players[0];
  if (keeper) await write("setKeeper", [keeper]);
  const now = (await client.getBlock()).timestamp;
  await write("createSeason", [
    {
      signupStart: now,
      roundInterval: ROUND_INTERVAL,
      minEntrants: 32,
      deathBps: [3000, 2000, 1500, 1000, 500],
      prisonBps: [2000, 1500, 1000, 500, 500],
    },
  ]);

  // Sign-up: Warriors trickle in from a few wallets.
  const ids = pickWarriors(FIELD);
  for (let i = 0; i < ids.length; i++) {
    const holder = players[i % players.length];
    await mined(
      await client.writeContract({
        address: warriors.address,
        abi: warriors.abi,
        functionName: "mint",
        args: [holder, ids[i]],
        account: owner,
      }),
    );
    await mined(
      await client.writeContract({
        address: warriors.address,
        abi: warriors.abi,
        functionName: "safeTransferFrom",
        args: [holder, mountain.address, ids[i]],
        account: holder,
      }),
    );
    if ((i + 1) % BATCH === 0) {
      console.log(`Sign-up: ${i + 1} of ${FIELD} entered.`);
      await sleep(STEP_MS);
    }
  }

  if (KEEPER) {
    // Play the oracle and the clock; the keeper makes every other move.
    console.log("Sign-up full. Handing over to the keeper.");
    for (;;) {
      const current = await season();
      // Finished or aborted.
      if (current.status >= 4) break;
      const block = await client.getBlock();
      const due =
        current.status === 1
          ? current.signupEnd
          : current.status === 3 && current.requestId === 0n
            ? current.nextRoundAt
            : 0n;
      if (due > block.timestamp) {
        await client.setNextBlockTimestamp({ timestamp: due });
        await client.mine({ blocks: 1 });
      }
      if (current.requestId !== 0n && !current.randomnessReady) {
        await fulfill();
        console.log("The oracle answered.");
      }
      await sleep(STEP_MS);
    }
    console.log("The event is over. Ctrl+C to stop the local chain.");
    return;
  }

  // Skip the last day of sign-up that the 32nd Warrior started.
  const { signupEnd } = await season();
  await client.setNextBlockTimestamp({ timestamp: signupEnd });
  await client.mine({ blocks: 1 });
  await write("closeSignup");
  console.log("Sign-up closed. Drawing the bracket.");
  await sleep(STEP_MS);
  await fulfill();
  await write("seedBracket", [2n ** 32n]);
  console.log("Bracket drawn.");
  await sleep(STEP_MS);

  for (;;) {
    const current = await season();
    // Status 3 = Running.
    if (current.status !== 3) break;
    const block = await client.getBlock();
    if (current.nextRoundAt > block.timestamp) {
      await client.setNextBlockTimestamp({ timestamp: current.nextRoundAt });
      await client.mine({ blocks: 1 });
    }
    await write("startRound");
    console.log(`Round ${current.round}: waiting for the oracle.`);
    await sleep(STEP_MS);
    await fulfill();
    for (;;) {
      const live = await season();
      if (live.round !== current.round || live.status !== 3) break;
      await write("resolveMatches", [BigInt(BATCH)]);
      await sleep(STEP_MS);
    }
    console.log(`Round ${current.round} done.`);
    await sleep(STEP_MS);
  }
  console.log("A champion is crowned. Ctrl+C to stop the local chain.");
};

main().catch((error: unknown) => {
  console.error(error);
  stop();
  process.exit(1);
});
