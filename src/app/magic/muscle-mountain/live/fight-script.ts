import { lossRoll, type BracketMatch } from "@/lib/muscle-mountain/bracket";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { fateLine, fillLine, type FateLines, type FightLines } from "../lore";

export type FoughtMatch = Extract<
  BracketMatch<MountainWarrior>,
  { kind: "fought" }
>;

export type Corner = "first" | "second";

// One step of a replayed fight. The result is already settled on chain; the
// script only decides how it is told.
export type Beat =
  | { kind: "intro"; line: string }
  | {
      kind: "entrance";
      corner: Corner;
      move: "strike" | "guard" | "flex";
      line: string;
    }
  | { kind: "exchange"; attacker: Corner; line: string }
  | { kind: "finish"; line: string }
  | { kind: "spin"; line: string }
  | { kind: "land"; roll: number; line: string };

export const BEAT_MS: Record<Beat["kind"], number> = {
  intro: 1400,
  entrance: 2600,
  exchange: 1400,
  finish: 1400,
  spin: 1600,
  land: 2000,
};

// Bit 0 of the seed picks the winner and bits 128 and up pick the loser's
// fate, so the telling draws from the bits in between and never hints at
// either.
const flavour = (seed: FoughtMatch["seed"]) =>
  (BigInt(seed) >> 8n) & ((1n << 112n) - 1n);

const take = (bits: bigint, offset: number, width: number) =>
  Number((bits >> BigInt(offset)) & ((1n << BigInt(width)) - 1n));

const fateText = (match: FoughtMatch, fates: FateLines) => {
  const name = match.loser.name;
  if (match.prisonRefused)
    return `The Prison refused ${name}. Free to go home!`;
  switch (match.fate) {
    case "fell":
      return fateLine(fates.fell, name);
    case "imprisoned":
      return fateLine(fates.jailed, name);
    case "freed":
      return fateLine(fates.freed, name);
  }
};

const entrance = (warrior: MountainWarrior, corner: Corner): Beat => {
  const { name, signature } = warrior;
  const motion = (move: "strike" | "guard" | "flex", line: string): Beat => ({
    kind: "entrance",
    corner,
    move,
    line,
  });
  if (!signature)
    return motion(
      "flex",
      `${name} chalks up. The crowd chants #${warrior.tokenId}!`,
    );
  const item = signature.name;
  const short = name.split(" ")[0];
  if (signature.companion && signature.part === "weapon") {
    const escort =
      signature.companion === "Robo Dog"
        ? "The Robo Dog fetches a dumbbell. Nobody threw one."
        : `The ${signature.companion} takes the best seat in the gym.`;
    return motion("strike", `${short} raises the ${item}. ${escort}`);
  }
  switch (signature.part) {
    case "weapon":
      return motion(
        "strike",
        `${short} swings the ${item}. The spotters take a step back.`,
      );
    case "shield":
      return motion(
        "guard",
        `${short} plants the ${item}. The mountain flinches first.`,
      );
    case "rune":
      return motion(
        "flex",
        `${short} calls on the ${item}. Every barbell rises an inch.`,
      );
    case "companion":
      return motion(
        "flex",
        `The ${item} leads ${short} to the ring. Two sets of fans go wild.`,
      );
    case "body":
    case "head":
      return motion(
        "flex",
        `${short} takes the stage. The front row unfurls a banner for “${item}”!`,
      );
  }
};

export const fightScript = (
  match: FoughtMatch,
  lines: FightLines,
  fates: FateLines,
): Beat[] => {
  const bits = flavour(match.seed);
  const names = { first: match.first.name, second: match.second.name };
  const exchanges = 2 + take(bits, 0, 1);
  const used = new Set<number>();
  const beats: Beat[] = [
    { kind: "intro", line: `${names.first} versus ${names.second}!` },
    entrance(match.first, "first"),
    entrance(match.second, "second"),
  ];
  for (let i = 0; i < exchanges; i++) {
    const attacker: Corner =
      take(bits, 1 + i * 9, 1) === 0 ? "first" : "second";
    const defender: Corner = attacker === "first" ? "second" : "first";
    // Step past moves already used so one fight never repeats itself.
    let move = take(bits, 2 + i * 9, 8) % lines.moves.length;
    while (used.has(move) && used.size < lines.moves.length)
      move = (move + 1) % lines.moves.length;
    used.add(move);
    beats.push({
      kind: "exchange",
      attacker,
      line: fillLine(lines.moves[move], {
        a: names[attacker],
        b: names[defender],
      }),
    });
  }
  const finisher = lines.finishers[take(bits, 40, 8) % lines.finishers.length];
  const ending = { w: match.winner.name, l: match.loser.name };
  beats.push(
    { kind: "finish", line: fillLine(finisher, ending) },
    { kind: "spin", line: fillLine(lines.rollIntro, ending) },
    { kind: "land", roll: lossRoll(match.seed), line: fateText(match, fates) },
  );
  return beats;
};
