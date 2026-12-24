import {
  buildBracket,
  type MountainOdds,
  type RoundOdds,
} from "@/lib/muscle-mountain/bracket";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { getLocalCharacterImageUrl } from "@/lib/character-image";
import type { FoughtMatch } from "./live/fight-script";

// A fixed opening draw keeps the server render and hydration identical.
export const firstDraw = {
  seedWord: 0x6d6f756e7461696en,
  roundWords: [11n, 22n, 33n, 44n],
};

export const shuffle = () => {
  const [seedWord, ...roundWords] = crypto.getRandomValues(
    new BigUint64Array(5),
  );
  return { seedWord, roundWords };
};

export const loadWarriors = async (id?: string): Promise<MountainWarrior[]> => {
  const response = await fetch(
    "/api/muscle-mountain/preview" + (id ? "?id=" + id : ""),
  );
  if (!response.ok) throw new Error("Roster unavailable");
  const data: unknown = await response.json();
  if (!Array.isArray(data) || data.length !== (id ? 1 : 16))
    throw new Error("Incomplete draw");
  return data.map((item: unknown) => {
    if (
      !item ||
      typeof item !== "object" ||
      !("tokenId" in item) ||
      typeof item.tokenId !== "string" ||
      !/^\d{1,5}$/.test(item.tokenId) ||
      !("name" in item) ||
      typeof item.name !== "string"
    )
      throw new Error("Missing Warrior");
    return {
      name: item.name,
      tokenId: item.tokenId,
      imageUrl: getLocalCharacterImageUrl("warriors", item.tokenId),
    };
  });
};

export type PreviewRound = RoundOdds & {
  name: string;
  start: number;
  fights: FoughtMatch[];
};

export const previewRounds = (
  entrants: readonly MountainWarrior[],
  odds: MountainOdds,
  draw: typeof firstDraw,
): PreviewRound[] => {
  const { rounds } = buildBracket({ entrants, odds, ...draw });
  // The preview always draws a full field of 16. Number the 15 fights in
  // playback order, so a winner can appear before their next rival is known.
  let start = 0;
  return rounds.map(({ name, matches, deathBps, prisonBps }) => {
    const fights = matches.filter(
      (match): match is FoughtMatch => match.kind === "fought",
    );
    const round = { name, start, fights, deathBps, prisonBps };
    start += fights.length;
    return round;
  });
};

export type Playback =
  | { kind: "ready"; played: number }
  | { kind: "clash" | "fate"; played: number; paused: boolean };

export const challenges = [
  "Let Them Fight!",
  "Onward to the Quarterfinals",
  "Into the Semifinals",
  "Crown the King",
];

export const announcement = (fights: FoughtMatch[]) => {
  const left = fights.length;
  const burned = fights.filter((fight) => fight.fate === "fell").length;
  const jailed = fights.filter((fight) => fight.fate === "imprisoned").length;
  const fates = [
    burned &&
      (burned === 1 ? "One met the flames." : `${burned} met the flames.`),
    jailed &&
      (jailed === 1
        ? "One was dragged off to the Forgotten Prison."
        : `${jailed} were dragged off to the Forgotten Prison.`),
  ]
    .filter(Boolean)
    .join(" ");
  const call =
    left === 8
      ? "Eight remain. The titan demands another round!"
      : left === 4
        ? "Four remain. The mountain shakes."
        : left === 2
          ? "Two remain. The crowd falls silent."
          : "The titan bows to the new king.";
  return (
    (fates ||
      (fights.length === 1
        ? "The runner-up walks free."
        : "Every defeated Warrior walks free.")) +
    " " +
    call
  );
};
