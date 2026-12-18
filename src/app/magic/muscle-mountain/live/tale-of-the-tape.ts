import { keccak256, stringToBytes } from "viem";
import type {
  BracketMatch,
  RoundOdds,
  SeasonBracket,
} from "@/lib/muscle-mountain/bracket";
import type { LiveEvent } from "@/lib/muscle-mountain/live-types";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import type { TapeLines } from "../lore";

// Made-up fighter stats for the hype card. They come from the token number
// alone, so a Warrior's tape never changes, and they have no bearing on any
// result.
export type Tape = {
  benchPress: number;
  legDay: number;
  aura: number;
  battleCry: string;
  protein: string;
};

const roll = (tokenId: string, stat: string) =>
  BigInt(keccak256(stringToBytes(`muscle-mountain:${stat}:${tokenId}`)));

const pick = <T>(items: readonly T[], value: bigint) =>
  items[Number(value % BigInt(items.length))];

export const tapeFor = (tokenId: string, lines: TapeLines): Tape => ({
  benchPress: 150 + Number(roll(tokenId, "bench") % 851n),
  legDay: Number(roll(tokenId, "legs") % 101n),
  aura: 1 + Number(roll(tokenId, "aura") % 10n),
  battleCry: pick(lines.battleCries, roll(tokenId, "cry")),
  protein: pick(lines.proteins, roll(tokenId, "protein")),
});

export type UpcomingFight = Extract<
  BracketMatch<MountainWarrior>,
  { kind: "pending" }
> & { civilWar: boolean };

export type UpNext = {
  round: number;
  name: string;
  odds: RoundOdds;
  // Unix seconds the round may start, or null once its fights are settling.
  startsAt: number | null;
  fights: UpcomingFight[];
  mainEvent: UpcomingFight;
};

// The next fights still to be settled, and the one to headline: a civil war
// between two Warriors from the same wallet if there is one, otherwise the
// heaviest combined bench press.
export const upNext = (
  event: LiveEvent,
  bracket: SeasonBracket<MountainWarrior>,
  lines: TapeLines,
): UpNext | null => {
  if (event.status !== "running") return null;
  const round = bracket.rounds.findLast((r) =>
    r.matches.some((m) => m.kind === "pending"),
  );
  if (!round) return null;
  const owners = new Map(event.entrants.map((e) => [e.tokenId, e.owner]));
  const fights = round.matches.flatMap((match): UpcomingFight[] =>
    match.kind === "pending"
      ? [
          {
            ...match,
            civilWar:
              owners.get(match.first.tokenId) ===
              owners.get(match.second.tokenId),
          },
        ]
      : [],
  );
  const weight = (fight: UpcomingFight) =>
    (fight.civilWar ? 1_000_000 : 0) +
    tapeFor(fight.first.tokenId, lines).benchPress +
    tapeFor(fight.second.tokenId, lines).benchPress;
  const mainEvent = fights.reduce((best, fight) =>
    weight(fight) > weight(best) ? fight : best,
  );
  const settling = event.randomnessReady && round.round === event.round;
  return {
    round: round.round,
    name: round.name,
    odds: { deathBps: round.deathBps, prisonBps: round.prisonBps },
    startsAt: settling ? null : event.nextRoundAt,
    fights,
    mainEvent,
  };
};
