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
  // Sign-up has ended: close it, which cancels below the minimum or asks the
  // oracle for the bracket's seed.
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

// True when an oracle request has been outstanding long enough to warn about.
export const oracleIsSlow = (season: KeeperSeason, now: bigint) =>
  (season.status === "seeding" || season.status === "running") &&
  season.requestId !== 0n &&
  !season.randomnessReady &&
  now - season.requestedAt >= ORACLE_SLOW_SECONDS;
