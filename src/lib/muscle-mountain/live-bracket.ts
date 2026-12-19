import { buildBracket, type RoundOdds, type SeasonBracket } from "./bracket";
import type { LiveEvent } from "./live-types";
import type { MountainWarrior } from "./warriors";

// Rebuild the bracket from on-chain randomness. A round whose word has arrived
// but whose matches are only partly settled shows the settled ones (below the
// contract's cursor) as fought and the rest as pending, so the page never
// announces a result before the chain does.
export const liveBracket = (
  event: LiveEvent,
): SeasonBracket<MountainWarrior> | null => {
  if (event.seedWord === null || event.entrants.length < 2) return null;
  const bracket = buildBracket({
    entrants: event.entrants,
    odds: event.odds,
    seedWord: BigInt(event.seedWord),
    roundWords: event.roundWords.map(BigInt),
  });
  const settling = event.status === "running" && event.randomnessReady;
  // An abort can only interrupt a round before the word arrives. Keep the
  // history of completed rounds, never an invented next fight.
  const visible =
    event.status === "aborted"
      ? event.roundWords.length
      : settling
        ? event.round
        : bracket.rounds.length;
  const fallen: MountainWarrior[] = [];
  const imprisoned: MountainWarrior[] = [];
  const rounds = bracket.rounds.slice(0, visible).map((round) => ({
    ...round,
    matches: round.matches.map((match) => {
      if (match.kind !== "fought") return match;
      if (
        settling &&
        round.round === event.round &&
        match.index >= event.cursor
      ) {
        return {
          kind: "pending" as const,
          index: match.index,
          first: match.first,
          second: match.second,
        };
      }
      const { loser } = match;
      // MatchResolved records the roll. A later PrisonRefused in the same
      // transaction changes custody, including after a subsequent claim.
      if (
        match.fate === "imprisoned" &&
        loser.roundOut === round.round &&
        (loser.status === "freed" || loser.status === "returned")
      ) {
        return { ...match, fate: "freed" as const, prisonRefused: true };
      }
      if (match.fate === "fell") fallen.push(loser);
      if (match.fate === "imprisoned") imprisoned.push(loser);
      return match;
    }),
  }));
  return {
    ...bracket,
    rounds,
    champion: event.status === "finished" ? bracket.champion : null,
    fallen,
    imprisoned,
  };
};

export type WarriorPath = {
  warrior: MountainWarrior;
  steps: {
    round: number;
    matchIndex: number;
    name: string;
    opponent: MountainWarrior | null;
    // The odds a loser of this round faced.
    odds: RoundOdds;
    result: "won" | "bye" | "pending" | "fell" | "imprisoned" | "freed";
  }[];
};

// One Warrior's climb so far, for "find your Warrior".
export const warriorPath = (
  bracket: SeasonBracket<MountainWarrior>,
  tokenId: string,
): WarriorPath | null => {
  let warrior: MountainWarrior | null = null;
  const steps: WarriorPath["steps"] = [];
  for (const round of bracket.rounds) {
    for (const match of round.matches) {
      if (match.kind === "bye") {
        if (match.warrior.tokenId !== tokenId) continue;
        warrior = match.warrior;
        steps.push({
          round: round.round,
          matchIndex: match.index,
          name: round.name,
          odds: { deathBps: round.deathBps, prisonBps: round.prisonBps },
          opponent: null,
          result: "bye",
        });
        continue;
      }
      const mine =
        match.first.tokenId === tokenId
          ? match.first
          : match.second.tokenId === tokenId
            ? match.second
            : null;
      if (!mine) continue;
      warrior = mine;
      const opponent = mine === match.first ? match.second : match.first;
      if (match.kind === "pending") {
        steps.push({
          round: round.round,
          matchIndex: match.index,
          name: round.name,
          odds: { deathBps: round.deathBps, prisonBps: round.prisonBps },
          opponent,
          result: "pending",
        });
        continue;
      }
      const won = match.winner === mine;
      steps.push({
        round: round.round,
        matchIndex: match.index,
        name: round.name,
        odds: { deathBps: round.deathBps, prisonBps: round.prisonBps },
        opponent,
        result: won
          ? "won"
          : match.fate === "fell"
            ? "fell"
            : match.fate === "imprisoned"
              ? "imprisoned"
              : "freed",
      });
    }
  }
  return warrior ? { warrior, steps } : null;
};
