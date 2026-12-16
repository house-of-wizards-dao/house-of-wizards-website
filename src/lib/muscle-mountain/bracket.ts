// Mirrors the bracket logic in contracts/muscle-mountain/src/MuscleMountain.sol.
// Given a season's on-chain random words, this rebuilds every pairing, result
// and death exactly; solidity-vectors.json pins the two implementations together.
import { encodeAbiParameters, keccak256, type Hex } from "viem";

export const BPS = 10_000;

// Death chances in basis points, indexed by rounds remaining like the contract.
export type DeathOdds = readonly [
  final: number,
  semifinals: number,
  quarterfinals: number,
  roundOf16: number,
  earlier: number,
];

export const PROPOSED_ODDS: DeathOdds = [5000, 3500, 2500, 1500, 1000];

export type BracketShape = { size: number; rounds: number; byes: number };

export const bracketShape = (entrants: number): BracketShape => {
  if (!Number.isInteger(entrants) || entrants < 2)
    throw new RangeError("A bracket needs at least two entrants.");
  let size = 1;
  let rounds = 0;
  while (size < entrants) {
    size *= 2;
    rounds++;
  }
  return { size, rounds, byes: size - entrants };
};

export const deathTier = (totalRounds: number, round: number) =>
  Math.min(totalRounds - round, 4);

export const deathChance = (
  odds: DeathOdds,
  totalRounds: number,
  round: number,
) => odds[deathTier(totalRounds, round)];

export const roundName = (totalRounds: number, round: number) => {
  const remaining = totalRounds - round;
  if (remaining === 0) return "Final";
  if (remaining === 1) return "Semifinals";
  if (remaining === 2) return "Quarterfinals";
  return `Round of ${2 ** (remaining + 1)}`;
};

const hashPair = (word: bigint, value: bigint) =>
  keccak256(
    encodeAbiParameters(
      [{ type: "uint256" }, { type: "uint256" }],
      [word, value],
    ),
  );

// Fisher-Yates shuffle of entrant indices, as applied by seedBracket.
export const shuffledOrder = (entrants: number, seedWord: bigint) => {
  const order = Array.from({ length: entrants }, (_, index) => index);
  for (let i = entrants - 1; i > 0; i--) {
    const j = Number(BigInt(hashPair(seedWord, BigInt(i))) % BigInt(i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
};

export const matchSeed = (roundWord: bigint, matchIndex: number): Hex =>
  hashPair(roundWord, BigInt(matchIndex));

export type MatchRoll = { firstWins: boolean; loserFalls: boolean };

export const rollMatch = (seed: Hex, deathBps: number): MatchRoll => {
  const value = BigInt(seed);
  return {
    firstWins: (value & 1n) === 0n,
    loserFalls: (value >> 128n) % BigInt(BPS) < BigInt(deathBps),
  };
};

export type BracketMatch<T> =
  | { kind: "bye"; index: number; warrior: T }
  | { kind: "pending"; index: number; first: T; second: T }
  | {
      kind: "fought";
      index: number;
      first: T;
      second: T;
      winner: T;
      loser: T;
      loserFell: boolean;
      seed: Hex;
    };

export type BracketRound<T> = {
  round: number;
  name: string;
  deathBps: number;
  matches: BracketMatch<T>[];
};

export type SeasonBracket<T> = {
  shape: BracketShape;
  rounds: BracketRound<T>[];
  champion: T | null;
  fallen: T[];
};

type Pairing<T> =
  { kind: "bye"; warrior: T } | { kind: "pair"; first: T; second: T };

const firstRoundPairings = <T>(
  entrants: readonly T[],
  order: readonly number[],
  { size, byes }: BracketShape,
): Pairing<T>[] =>
  Array.from({ length: size / 2 }, (_, index) => {
    if (index < byes) return { kind: "bye", warrior: entrants[order[index]] };
    const base = byes + 2 * (index - byes);
    return {
      kind: "pair",
      first: entrants[order[base]],
      second: entrants[order[base + 1]],
    };
  });

// Rounds with a known word are resolved; the first round without one is shown
// as pending pairings, and later rounds are not yet known.
export const buildBracket = <T>({
  entrants,
  odds,
  seedWord,
  roundWords,
}: {
  entrants: readonly T[];
  odds: DeathOdds;
  seedWord: bigint;
  roundWords: readonly bigint[];
}): SeasonBracket<T> => {
  const shape = bracketShape(entrants.length);
  let pairings = firstRoundPairings(
    entrants,
    shuffledOrder(entrants.length, seedWord),
    shape,
  );
  const rounds: BracketRound<T>[] = [];
  const fallen: T[] = [];
  for (let round = 1; round <= shape.rounds; round++) {
    const deathBps = deathChance(odds, shape.rounds, round);
    const word = roundWords.at(round - 1);
    const name = roundName(shape.rounds, round);
    if (word === undefined) {
      rounds.push({
        round,
        name,
        deathBps,
        matches: pairings.map((pairing, index) =>
          pairing.kind === "bye"
            ? { kind: "bye", index, warrior: pairing.warrior }
            : {
                kind: "pending",
                index,
                first: pairing.first,
                second: pairing.second,
              },
        ),
      });
      return { shape, rounds, champion: null, fallen };
    }
    const matches: BracketMatch<T>[] = pairings.map((pairing, index) => {
      if (pairing.kind === "bye")
        return { kind: "bye", index, warrior: pairing.warrior };
      const seed = matchSeed(word, index);
      const { firstWins, loserFalls } = rollMatch(seed, deathBps);
      const [winner, loser] = firstWins
        ? [pairing.first, pairing.second]
        : [pairing.second, pairing.first];
      if (loserFalls) fallen.push(loser);
      return {
        kind: "fought",
        index,
        first: pairing.first,
        second: pairing.second,
        winner,
        loser,
        loserFell: loserFalls,
        seed,
      };
    });
    rounds.push({ round, name, deathBps, matches });
    const winners = matches.map((match) =>
      match.kind === "bye"
        ? match.warrior
        : match.kind === "fought"
          ? match.winner
          : match.first,
    );
    pairings = Array.from({ length: winners.length / 2 }, (_, index) => ({
      kind: "pair",
      first: winners[2 * index],
      second: winners[2 * index + 1],
    }));
    if (round === shape.rounds)
      return { shape, rounds, champion: winners[0], fallen };
  }
  return { shape, rounds, champion: null, fallen };
};

// Exact expected burns: the number of fought matches in each round is fixed,
// and only losers roll.
export const expectedBurns = (entrants: number, odds: DeathOdds) => {
  const { size, rounds, byes } = bracketShape(entrants);
  let total = 0;
  for (let round = 1; round <= rounds; round++) {
    const fought = round === 1 ? size / 2 - byes : size >> round;
    total += (fought * deathChance(odds, rounds, round)) / BPS;
  }
  return total;
};
