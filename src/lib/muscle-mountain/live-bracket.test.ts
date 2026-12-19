import { PROPOSED_ODDS } from "./bracket";
import { liveBracket, warriorPath } from "./live-bracket";
import type { LiveEvent } from "./live-types";

const entrants = Array.from({ length: 11 }, (_, index) => ({
  tokenId: String(index),
  name: `Warrior ${index}`,
  imageUrl: "",
  owner: "0x0000000000000000000000000000000000000001",
  status: "entered" as const,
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
  nextRoundAt: 0,
  minEntrants: 2,
  odds: PROPOSED_ODDS,
  round: 1,
  totalRounds: 4,
  bracketSize: 16,
  byes: 5,
  cursor: 0,
  randomnessReady: false,
  fallen: 0,
  imprisoned: 0,
  entrants,
  seedWord: "12648430",
  roundWords: [],
  ...overrides,
});

describe("liveBracket", () => {
  it("has no bracket before the draw", () => {
    expect(
      liveBracket(event({ status: "seeding", seedWord: null })),
    ).toBeNull();
  });

  it("shows the first round as pending until its randomness arrives", () => {
    const bracket = liveBracket(event({}));
    expect(bracket?.rounds).toHaveLength(1);
    expect(
      bracket?.rounds[0].matches.every((match) => match.kind !== "fought"),
    ).toBe(true);
  });

  it("only reveals matches the contract has settled", () => {
    // 5 byes, then 3 fought matches at indices 5-7; the cursor stops after 6.
    const bracket = liveBracket(
      event({ randomnessReady: true, cursor: 7, roundWords: ["1001"] }),
    );
    expect(bracket?.rounds).toHaveLength(1);
    const kinds = bracket?.rounds[0].matches.map((match) => match.kind);
    expect(kinds).toEqual([
      "bye",
      "bye",
      "bye",
      "bye",
      "bye",
      "fought",
      "fought",
      "pending",
    ]);
    expect(bracket?.champion).toBeNull();
  });

  it("shows the whole tournament once finished", () => {
    const bracket = liveBracket(
      event({
        status: "finished",
        round: 4,
        roundWords: ["1001", "1002", "1003", "1004"],
      }),
    );
    expect(bracket?.rounds).toHaveLength(4);
    expect(bracket?.champion).not.toBeNull();
  });
});

describe("warriorPath", () => {
  it("follows one Warrior through every round it reached", () => {
    const bracket = liveBracket(
      event({
        status: "finished",
        round: 4,
        roundWords: ["1001", "1002", "1003", "1004"],
      }),
    );
    if (!bracket?.champion) throw new Error("expected a champion");
    const path = warriorPath(bracket, bracket.champion.tokenId);
    expect(path?.steps).toHaveLength(4);
    expect(
      path?.steps.every(
        (step) => step.result === "won" || step.result === "bye",
      ),
    ).toBe(true);
    expect(warriorPath(bracket, "999")).toBeNull();
  });
});

it("preserves completed fights on abort, including refused prisoners after a claim", () => {
  const e = event({
    status: "aborted",
    round: 2,
    roundWords: ["1001"],
    odds: {
      death: [0, 0, 0, 0, 0],
      prison: [10000, 10000, 10000, 10000, 10000],
    },
  });
  const jailed = liveBracket(e)?.imprisoned;
  if (!jailed?.length) throw new Error("No prisoner");
  e.entrants = e.entrants.map((w) =>
    w === jailed[0] ? { ...w, status: "returned", roundOut: 1 } : w,
  );
  const bracket = liveBracket(e);
  expect(bracket?.rounds).toHaveLength(1);
  expect(bracket?.imprisoned).toHaveLength(jailed.length - 1);
  expect(bracket?.rounds[0].matches[5]).toMatchObject({
    kind: "fought",
    prisonRefused: true,
    fate: "freed",
  });
  expect(
    bracket && warriorPath(bracket, jailed[0].tokenId)?.steps.at(-1)?.result,
  ).toBe("freed");
});
