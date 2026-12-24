import {
  PROPOSED_ODDS,
  bracketShape,
  buildBracket,
  expectedFates,
  roundName,
  roundOdds,
  shuffledOrder,
  type MountainOdds,
  type TierOdds,
} from "./bracket";
import vectors from "./solidity-vectors.json";

const FALLEN = 3;
const CHAMPION = 4;
const IMPRISONED = 6;

describe("bracketShape", () => {
  it.each([
    [2, 2, 1, 0],
    [5, 8, 3, 3],
    [32, 32, 5, 0],
    [37, 64, 6, 27],
    [1024, 1024, 10, 0],
  ])("sizes %i entrants", (entrants, size, rounds, byes) => {
    expect(bracketShape(entrants)).toEqual({ size, rounds, byes });
  });

  it("rejects fields smaller than two", () => {
    expect(() => bracketShape(1)).toThrow(RangeError);
  });
});

describe("rounds", () => {
  it("names rounds from the final backwards", () => {
    expect([1, 2, 3, 4, 5, 6].map((round) => roundName(6, round))).toEqual([
      "Round of 64",
      "Round of 32",
      "Round of 16",
      "Quarterfinals",
      "Semifinals",
      "Final",
    ]);
  });

  it("raises death and prison chances toward the final", () => {
    expect(
      [1, 2, 3, 4, 5, 6].map((round) => roundOdds(PROPOSED_ODDS, 6, round)),
    ).toEqual([
      { deathBps: 500, prisonBps: 500 },
      { deathBps: 500, prisonBps: 500 },
      { deathBps: 1000, prisonBps: 500 },
      { deathBps: 1500, prisonBps: 1000 },
      { deathBps: 2000, prisonBps: 1500 },
      { deathBps: 3000, prisonBps: 2000 },
    ]);
  });
});

it("shuffles every entrant into exactly one position", () => {
  const order = shuffledOrder(37, 0xbeefn);
  expect([...order].sort((a, b) => a - b)).toEqual(
    Array.from({ length: 37 }, (_, index) => index),
  );
});

describe("matches the Solidity contract", () => {
  it.each(vectors.cases.map((vector) => [vector.entrants, vector] as const))(
    "replays a %i-Warrior season exactly",
    (_, vector) => {
      const entrants = Array.from(
        { length: vector.entrants },
        (_, index) => index,
      );
      const bracket = buildBracket({
        entrants,
        odds: {
          death: vector.odds as unknown as TierOdds,
          prison: vector.prisonOdds as unknown as TierOdds,
        },
        seedWord: BigInt(vector.seedWord),
        roundWords: vector.roundWords.map(BigInt),
      });

      const pairings = bracket.rounds.flatMap((round) =>
        round.matches.map((match) =>
          match.kind === "bye"
            ? [round.round, match.index, match.warrior, null]
            : [round.round, match.index, match.first, match.second],
        ),
      );
      expect(pairings).toEqual(vector.matches);

      const fallen = vector.statuses
        .filter(([, status]) => status === FALLEN)
        .map(([token]) => token);
      expect([...bracket.fallen].sort((a, b) => a - b)).toEqual(fallen);
      const imprisoned = vector.statuses
        .filter(([, status]) => status === IMPRISONED)
        .map(([token]) => token);
      expect([...bracket.imprisoned].sort((a, b) => a - b)).toEqual(imprisoned);
      const champion = vector.statuses.find(
        ([, status]) => status === CHAMPION,
      );
      expect(bracket.champion).toBe(champion?.[0]);

      const roundOut = new Map(
        vector.statuses.map(([token, , out]) => [token, out]),
      );
      for (const round of bracket.rounds)
        for (const match of round.matches)
          if (match.kind === "fought")
            expect(roundOut.get(match.loser)).toBe(round.round);
    },
  );
});

describe("buildBracket", () => {
  const entrants = Array.from({ length: 11 }, (_, index) => `Warrior ${index}`);

  it("shows the next round as pending pairings and stops there", () => {
    const bracket = buildBracket({
      entrants,
      odds: PROPOSED_ODDS,
      seedWord: 1n,
      roundWords: [2n],
    });
    expect(bracket.rounds.map((round) => round.name)).toEqual([
      "Opening play-ins",
      "Quarterfinals",
    ]);
    expect(
      bracket.rounds[0].matches.some((match) => match.kind === "fought"),
    ).toBe(true);
    expect(
      bracket.rounds[1].matches.every((match) => match.kind === "pending"),
    ).toBe(true);
    expect(bracket.champion).toBeNull();
  });

  const none: TierOdds = [0, 0, 0, 0, 0];
  const all: TierOdds = [10_000, 10_000, 10_000, 10_000, 10_000];
  const run = (odds: MountainOdds) =>
    buildBracket({
      entrants,
      odds,
      seedWord: 9n,
      roundWords: [1n, 2n, 3n, 4n],
    });

  it("frees every loser with zero odds and burns every loser at certainty", () => {
    const safe = run({ death: none, prison: none });
    expect(safe.fallen).toHaveLength(0);
    expect(safe.imprisoned).toHaveLength(0);
    const certain = run({ death: all, prison: none });
    expect(certain.fallen).toHaveLength(10);
    expect(certain.fallen).not.toContain(certain.champion);
  });

  it("sends every loser to prison when prison is certain", () => {
    const jailed = run({ death: none, prison: all });
    expect(jailed.imprisoned).toHaveLength(10);
    expect(jailed.fallen).toHaveLength(0);
    expect(jailed.imprisoned).not.toContain(jailed.champion);
  });
});

describe("expectedFates", () => {
  it("splits the old total risk between death and prison", () => {
    const fates = expectedFates(32, PROPOSED_ODDS);
    expect(fates.fallen).toBeCloseTo(2.9, 5);
    expect(fates.imprisoned).toBeCloseTo(2.1, 5);
  });

  it("does not count byes", () => {
    const all: TierOdds = [10_000, 10_000, 10_000, 10_000, 10_000];
    const none: TierOdds = [0, 0, 0, 0, 0];
    expect(expectedFates(5, { death: all, prison: none }).fallen).toBe(4);
    expect(expectedFates(5, { death: none, prison: all }).imprisoned).toBe(4);
  });
});
