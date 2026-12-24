import type { MountainOdds } from "./bracket";
import type { MountainWarrior } from "./warriors";

export type LiveStatus =
  "unscheduled" | "signup" | "seeding" | "running" | "finished" | "aborted";

export type LiveEntrantStatus =
  "entered" | "freed" | "fallen" | "champion" | "returned" | "imprisoned";

export type LiveEntrant = MountainWarrior & {
  // The holder immediately before entry, lowercased, even if a delegate entered it.
  owner: string;
  status: LiveEntrantStatus;
  // One-based round the Warrior lost in; zero while still climbing.
  roundOut: number;
};

// Where the tournament lives, so the browser can send transactions to it.
export type MountainContract = {
  chainId: 1 | 31337;
  mountain: `0x${string}`;
  warriors: `0x${string}`;
};

// JSON-safe view of the tournament, as served to the live page. Times are Unix
// seconds; random words are decimal strings.
export type LiveSnapshot =
  | { status: "unscheduled"; source: "local" | "mainnet" | "none" }
  | {
      status: Exclude<LiveStatus, "unscheduled">;
      source: "local" | "mainnet";
      contract: MountainContract;
      chainTime: number;
      seasonId: number;
      signupStart: number;
      // When sign-up closes: zero until the field reaches minEntrants, then a
      // day after that. Once set, every entry is final and it never moves.
      signupEnd: number;
      nextRoundAt: number;
      minEntrants: number;
      odds: MountainOdds;
      round: number;
      totalRounds: number;
      bracketSize: number;
      byes: number;
      cursor: number;
      randomnessReady: boolean;
      fallen: number;
      imprisoned: number;
      entrants: LiveEntrant[];
      seedWord: string | null;
      roundWords: string[];
    };

export type LiveEvent = Exclude<LiveSnapshot, { status: "unscheduled" }>;
