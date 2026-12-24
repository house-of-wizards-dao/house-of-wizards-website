// Mirrors the bracket logic in contracts/muscle-mountain/src/MuscleMountain.sol.
// Given a season's on-chain random words, this rebuilds every pairing, result
// and loser's fate exactly; solidity-vectors.json pins the two implementations
// together.
import { encodeAbiParameters, keccak256, type Hex } from "viem";

export const BPS = 10_000;

// Chances in basis points, indexed by rounds remaining like the contract.
export type TierOdds = readonly [
  final: number,
  semifinals: number,
  quarterfinals: number,
  roundOf16: number,
  earlier: number,
];

// A loser dies under death, goes to the Forgotten Prison under death + prison,
// and is otherwise freed. Death plus prison never exceeds BPS in a tier.
export type MountainOdds = { death: TierOdds; prison: TierOdds };

export const PROPOSED_ODDS: MountainOdds = {
  death: [3000, 2000, 1500, 1000, 500],
  prison: [2000, 1500, 1000, 500, 500],
};

export type LoserFate = "freed" | "fell" | "imprisoned";

export type RoundOdds = { deathBps: number; prisonBps: number };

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

// Mirrors PLAY_IN_BREAK in MuscleMountain.sol. Live countdowns always use nextRoundAt.
export const PLAY_IN_BREAK_MINUTES = 15;

// All byes are drawn up front, leaving a full bracket for round two.
export const openingDraw = (entrants: number) => {
  const { size, byes } = bracketShape(entrants);
  const fights = size / 2 - byes;
  if (!byes)
    return `All ${entrants.toLocaleString("en-US")} Warriors fight in round one. No byes.`;
  const opening =
    fights === 1
      ? "Two Warriors face off in a play-in."
      : `${(fights * 2).toLocaleString("en-US")} Warriors compete in ${fights.toLocaleString("en-US")} play-ins.`;
  const pass =
    byes === 1
      ? "One Warrior gets a bye."
      : `${byes.toLocaleString("en-US")} Warriors get byes.`;
  const winners = fights === 1 ? "The winner fights" : "The winners fight";
  return `${opening} ${pass} ${winners} again on opening night. The round of ${(size / 2).toLocaleString("en-US")} can start ${PLAY_IN_BREAK_MINUTES} minutes after the last play-in settles.`;
};

export const deathTier = (totalRounds: number, round: number) =>
  Math.min(totalRounds - round, 4);

export const roundOdds = (
  odds: MountainOdds,
  totalRounds: number,
  round: number,
): RoundOdds => {
  const tier = deathTier(totalRounds, round);
  return { deathBps: odds.death[tier], prisonBps: odds.prison[tier] };
};

export const roundName = (totalRounds: number, round: number, byes = 0) => {
  if (round === 1 && byes > 0)
    return 2 ** (totalRounds - 1) - byes === 1
      ? "Opening play-in"
      : "Opening play-ins";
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

export type MatchRoll = { firstWins: boolean; fate: LoserFate };

// The loser's roll, 0 to BPS - 1: below deathBps dies, then prison, then free.
export const lossRoll = (seed: Hex) =>
  Number((BigInt(seed) >> 128n) % BigInt(BPS));

export const fateForRoll = (
  roll: number,
  { deathBps, prisonBps }: RoundOdds,
): LoserFate =>
  roll < deathBps
    ? "fell"
    : roll < deathBps + prisonBps
      ? "imprisoned"
      : "freed";

export const rollMatch = (seed: Hex, odds: RoundOdds): MatchRoll => ({
  firstWins: (BigInt(seed) & 1n) === 0n,
  fate: fateForRoll(lossRoll(seed), odds),
});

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
      fate: LoserFate;
      prisonRefused?: boolean;
      seed: Hex;
    };

export type BracketRound<T> = RoundOdds & {
  round: number;
  name: string;
  matches: BracketMatch<T>[];
};

export type SeasonBracket<T> = {
  shape: BracketShape;
  rounds: BracketRound<T>[];
  champion: T | null;
  fallen: T[];
  imprisoned: T[];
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
  odds: MountainOdds;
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
  const imprisoned: T[] = [];
  for (let round = 1; round <= shape.rounds; round++) {
    const chances = roundOdds(odds, shape.rounds, round);
    const word = roundWords.at(round - 1);
    const name = roundName(shape.rounds, round, shape.byes);
    if (word === undefined) {
      rounds.push({
        round,
        name,
        ...chances,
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
      return { shape, rounds, champion: null, fallen, imprisoned };
    }
    const matches: BracketMatch<T>[] = pairings.map((pairing, index) => {
      if (pairing.kind === "bye")
        return { kind: "bye", index, warrior: pairing.warrior };
      const seed = matchSeed(word, index);
      const { firstWins, fate } = rollMatch(seed, chances);
      const [winner, loser] = firstWins
        ? [pairing.first, pairing.second]
        : [pairing.second, pairing.first];
      if (fate === "fell") fallen.push(loser);
      if (fate === "imprisoned") imprisoned.push(loser);
      return {
        kind: "fought",
        index,
        first: pairing.first,
        second: pairing.second,
        winner,
        loser,
        fate,
        seed,
      };
    });
    rounds.push({ round, name, ...chances, matches });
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
      return { shape, rounds, champion: winners[0], fallen, imprisoned };
  }
  return { shape, rounds, champion: null, fallen, imprisoned };
};

// Exact expected losses: the number of fought matches in each round is fixed,
// and only losers roll.
export const expectedFates = (entrants: number, odds: MountainOdds) => {
  const { size, rounds, byes } = bracketShape(entrants);
  let fallen = 0;
  let imprisoned = 0;
  for (let round = 1; round <= rounds; round++) {
    const fought = round === 1 ? size / 2 - byes : size >> round;
    const { deathBps, prisonBps } = roundOdds(odds, rounds, round);
    fallen += (fought * deathBps) / BPS;
    imprisoned += (fought * prisonBps) / BPS;
  }
  return { fallen, imprisoned };
};
