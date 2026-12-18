import { PROPOSED_ODDS } from "./bracket";
import { liveBracket } from "./live-bracket";
import type { LiveEntrant, LiveEvent } from "./live-types";
import { results, standing } from "./standing";

const OWNER = "0x00000000000000000000000000000000000000aa";

const entrants: LiveEntrant[] = Array.from({ length: 8 }, (_, index) => ({
  tokenId: String(index),
  name: `Warrior ${index}`,
  imageUrl: "",
  owner: OWNER,
  status: "entered",
  roundOut: 0,
}));

const event = (overrides: Partial<LiveEvent>): LiveEvent => ({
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

const standingsOf = (e: LiveEvent) => {
  const bracket = liveBracket(e);
  return e.entrants.map((entrant) => standing(e, bracket, entrant));
};

describe("standing", () => {
  it("is just entered before the draw", () => {
    const e = event({ status: "signup", seedWord: null });
    expect(standingsOf(e).every((s) => s.kind === "entered")).toBe(true);
  });

  it("names the opponent and start time before a round starts", () => {
    const standings = standingsOf(event({}));
    for (const s of standings) {
      if (s.kind !== "drawn") throw new Error(`unexpected ${s.kind}`);
      expect(s.startsAt).toBe(5000);
      expect(s.roundName).toBe("Quarterfinals");
      expect(s.odds).toEqual({ deathBps: 1500, prisonBps: 1000 });
    }
  });

  it("is fighting now while the round settles", () => {
    const standings = standingsOf(
      event({ randomnessReady: true, cursor: 0, roundWords: ["11"] }),
    );
    expect(
      standings.every((s) => s.kind === "drawn" && s.startsAt === null),
    ).toBe(true);
  });

  it("splits winners and losers once a round is settled", () => {
    const e = event({ round: 2, roundWords: ["11"] });
    const standings = standingsOf(e);
    expect(standings.filter((s) => s.kind === "drawn")).toHaveLength(4);
    const out = standings.filter((s) => s.kind === "out");
    expect(out).toHaveLength(4);
    for (const s of out) if (s.kind === "out") expect(s.round).toBe(1);
  });

  it("waits for the opponent while the rest of the round settles", () => {
    // Match 0 settled, matches 1-3 still to come.
    const e = event({ randomnessReady: true, cursor: 1, roundWords: ["11"] });
    const kinds = standingsOf(e).map((s) => s.kind);
    expect(kinds.filter((k) => k === "through")).toHaveLength(1);
    expect(kinds.filter((k) => k === "out")).toHaveLength(1);
    expect(kinds.filter((k) => k === "drawn")).toHaveLength(6);
  });

  it("crowns the champion and refunds a called-off event", () => {
    const finished = event({
      status: "finished",
      round: 3,
      roundWords: ["11", "22", "33"],
      entrants: entrants.map((w, i) =>
        i === 0 ? { ...w, status: "champion" } : w,
      ),
    });
    expect(standingsOf(finished)[0]).toEqual({ kind: "champion" });
    const cancelled = event({ status: "cancelled", seedWord: null });
    expect(standingsOf(cancelled)[0]).toEqual({
      kind: "refunded",
      claimed: false,
    });
  });
});

describe("results", () => {
  it("lists each fight a Warrior has had with its match index", () => {
    const e = event({ round: 3, roundWords: ["11", "22"] });
    const bracket = liveBracket(e);
    if (!bracket) throw new Error("no bracket");
    const all = entrants.flatMap((w) => results(bracket, w.tokenId));
    // 4 fights in round 1 and 2 in round 2, two Warriors each.
    expect(all).toHaveLength(12);
    for (const result of all) {
      const match = bracket.rounds[result.round - 1].matches[result.matchIndex];
      expect(match.kind).toBe("fought");
    }
  });
});
