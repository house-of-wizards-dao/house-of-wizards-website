// The keeper: whoever keeps the one-time event moving. Every step the contract
// needs after sign-up opens is an open call anyone can make once it is due;
// this works out which one is due now. Pure, so it can be tested without a
// chain, and shared by the keeper script and any scheduler that runs it.

// Contract enum order: SeasonStatus in MuscleMountain.sol.
export const SEASON_STATUS = [
  "unscheduled",
  "signup",
  "seeding",
  "running",
  "finished",
  "aborted",
] as const;

export type SeasonStatus = (typeof SEASON_STATUS)[number];

// The fields of getSeason the keeper looks at.
export type KeeperSeason = {
  status: SeasonStatus;
  signupEnd: bigint;
  nextRoundAt: bigint;
  requestId: bigint;
  randomnessReady: boolean;
  requestedAt: bigint;
};

export type KeeperStep =
  // Sign-up has ended: close it, which asks the oracle for the
  // bracket's seed.
  | { kind: "closeSignup" }
  // The seed has arrived: shuffle the bracket, in batches.
  | { kind: "seedBracket" }
  // A round is due: ask the oracle for its coin flips.
  | { kind: "startRound" }
  // The round's randomness has arrived: settle its fights, in batches.
  | { kind: "resolveMatches" }
  // Nothing is due yet; `until` is when to look again, if known.
  | { kind: "wait"; reason: string; until: bigint | null }
  // The event is over, one way or another. Nothing more to do.
  | { kind: "done"; reason: string };

// How long the oracle may take before a human should look. The contract
// itself only allows an abort after STALL_TIMEOUT (7 days).
export const ORACLE_SLOW_SECONDS = 3600n;

export const nextKeeperStep = (
  season: KeeperSeason,
  now: bigint,
): KeeperStep => {
  switch (season.status) {
    case "unscheduled":
      return { kind: "done", reason: "No event has been scheduled." };
    case "finished":
      return {
        kind: "done",
        reason: "The event is over: a champion is crowned.",
      };
    case "aborted":
      return { kind: "done", reason: "The event was aborted." };
    case "signup":
      if (season.signupEnd === 0n)
        return {
          kind: "wait",
          reason: "Waiting for enough Warriors to start the countdown.",
          until: null,
        };
      return now >= season.signupEnd
        ? { kind: "closeSignup" }
        : {
            kind: "wait",
            reason: "Sign-up is still open.",
            until: season.signupEnd,
          };
    case "seeding":
      return season.randomnessReady
        ? { kind: "seedBracket" }
        : {
            kind: "wait",
            reason: "Waiting for the oracle to seed the bracket.",
            until: null,
          };
    case "running":
      if (season.randomnessReady) return { kind: "resolveMatches" };
      if (season.requestId !== 0n)
        return {
          kind: "wait",
          reason: "Waiting for the oracle to flip this round's coins.",
          until: null,
        };
      return now >= season.nextRoundAt
        ? { kind: "startRound" }
        : {
            kind: "wait",
            reason: "The next round isn't due yet.",
            until: season.nextRoundAt,
          };
  }
};

// Chainlink answers only while the subscription holds the most a request could
// cost: 200 gwei x 400,000 gas x 1.24. A request left unanswered for 24 hours
// expires, and the contract can't ask again, so this must reach a person early.
export const MIN_SUBSCRIPTION_WEI = 10n ** 17n;

export type Subscription = {
  nativeBalance: bigint;
  consumers: readonly string[];
};

// What stops the oracle from answering this tournament, if anything.
export const subscriptionProblem = (
  { nativeBalance, consumers }: Subscription,
  mountain: string,
) => {
  if (!consumers.some((c) => c.toLowerCase() === mountain.toLowerCase()))
    return "The tournament is not a consumer of the Chainlink subscription. Add it now.";
  return nativeBalance < MIN_SUBSCRIPTION_WEI
    ? "The Chainlink subscription is below 0.1 ETH, so the oracle may not answer. Top it up now: a request expires after 24 hours and cannot be repeated."
    : null;
};

// Checks in a row that may fail before a timed run stops and reports it.
export const MAX_FAILED_CHECKS = 10;

export type KeeperRun = {
  // When a timed run should stop, in milliseconds, or null to run forever.
  endsAt: number | null;
  alarmed: boolean;
  failedChecks: number;
};

// Whether to check again. GitHub only reports a run once it ends, so a timed run
// stops early when a person is needed instead of sitting on it for hours.
export const afterCheck = (
  { endsAt, alarmed, failedChecks }: KeeperRun,
  now: number,
): "continue" | "finish" | "fail" => {
  if (endsAt === null) return "continue";
  if (alarmed || failedChecks >= MAX_FAILED_CHECKS) return "fail";
  return now >= endsAt ? "finish" : "continue";
};

// True when an oracle request has been outstanding long enough to warn about.
export const oracleIsSlow = (season: KeeperSeason, now: bigint) =>
  (season.status === "seeding" || season.status === "running") &&
  season.requestId !== 0n &&
  !season.randomnessReady &&
  now - season.requestedAt >= ORACLE_SLOW_SECONDS;
