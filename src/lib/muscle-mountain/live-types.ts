import type { MountainOdds } from "./bracket";
import type { MountainWarrior } from "./warriors";

export type LiveStatus =
  | "unscheduled"
  | "signup"
  | "seeding"
  | "running"
  | "finished"
  | "cancelled"
  | "aborted";

export type LiveEntrantStatus =
  "entered" | "freed" | "fallen" | "champion" | "returned" | "imprisoned";

export type LiveEntrant = MountainWarrior & {
  // The wallet that entered the Warrior, lowercased.
  owner: string;
  status: LiveEntrantStatus;
  // One-based round the Warrior lost in; zero while still climbing.
  roundOut: number;
};

// JSON-safe view of the tournament, as served to the live page. Times are Unix
// seconds; random words are decimal strings.
export type LiveSnapshot =
  | { status: "unscheduled"; source: "local" | "mainnet" | "none" }
  | {
      status: Exclude<LiveStatus, "unscheduled">;
      source: "local" | "mainnet";
      chainTime: number;
      seasonId: number;
      signupStart: number;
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
