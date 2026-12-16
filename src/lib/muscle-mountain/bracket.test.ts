import {
  PROPOSED_ODDS,
  bracketShape,
  buildBracket,
  deathChance,
  expectedBurns,
  roundName,
  shuffledOrder,
  type DeathOdds,
} from "./bracket";
import vectors from "./solidity-vectors.json";

const FALLEN = 3;
const CHAMPION = 4;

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

  it("raises the death chance toward the final", () => {
    expect(
      [1, 2, 3, 4, 5, 6].map((round) => deathChance(PROPOSED_ODDS, 6, round)),
    ).toEqual([1000, 1000, 1500, 2500, 3500, 5000]);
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
        odds: vector.odds as unknown as DeathOdds,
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
      "Round of 16",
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

  it("never burns with zero odds and burns every loser at certainty", () => {
    const run = (odds: DeathOdds) =>
      buildBracket({
        entrants,
        odds,
        seedWord: 9n,
        roundWords: [1n, 2n, 3n, 4n],
      });
    expect(run([0, 0, 0, 0, 0]).fallen).toHaveLength(0);
    const certain = run([10_000, 10_000, 10_000, 10_000, 10_000]);
    expect(certain.fallen).toHaveLength(10);
    expect(certain.fallen).not.toContain(certain.champion);
  });
});

describe("expectedBurns", () => {
  it("matches the spec's simulated averages", () => {
    expect(expectedBurns(32, PROPOSED_ODDS)).toBeCloseTo(5.0, 1);
    expect(expectedBurns(64, PROPOSED_ODDS)).toBeCloseTo(8.2, 1);
    expect(expectedBurns(128, PROPOSED_ODDS)).toBeCloseTo(14.6, 1);
  });

  it("does not count byes", () => {
    expect(expectedBurns(5, [10_000, 10_000, 10_000, 10_000, 10_000])).toBe(4);
  });
});
