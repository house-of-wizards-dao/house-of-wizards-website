import { PROPOSED_ODDS } from "./bracket";
import type { LiveEntrant, LiveEvent } from "./live-types";
const OWNER = "0x00000000000000000000000000000000000000aa";

export const entrants: LiveEntrant[] = Array.from({ length: 8 }, (_, index) => ({
  tokenId: String(index),
  name: `Warrior ${index}`,
  imageUrl: "",
  owner: OWNER,
  status: "entered",
  roundOut: 0,
}));

export const event = (overrides: Partial<LiveEvent>): LiveEvent => ({
  status: "running",
  source: "local",
  contract: {
    chainId: 31337,
    mountain: "0x00000000000000000000000000000000000000f1",
    warriors: "0x00000000000000000000000000000000000000f2",
  },
  chainTime: 0,
  seasonId: 1,
  signupStart: 0,
  signupEnd: 0,
  nextRoundAt: 5000,
  minEntrants: 2,
  odds: PROPOSED_ODDS,
  round: 1,
  totalRounds: 3,
  bracketSize: 8,
  byes: 0,
  cursor: 0,
  randomnessReady: false,
  fallen: 0,
  imprisoned: 0,
  entrants,
  seedWord: "7",
  roundWords: [],
  ...overrides,
});
