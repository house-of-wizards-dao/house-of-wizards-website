import {
  lossRoll,
  type BracketRound,
  type BracketMatch,
} from "@/lib/muscle-mountain/bracket";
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
  | { kind: "rivalry"; line: string }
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

const MINIMUM_MS: Record<Beat["kind"], number> = {
  intro: 2400,
  entrance: 3200,
  rivalry: 3200,
  exchange: 3000,
  finish: 3400,
  spin: 2800,
  land: 3500,
};

// Leave a moment to watch the hit, then time the actual commentary.
// Long Warrior names need more room even when they count as a single word.
export const beatDurationMs = ({ kind, line }: Beat) => {
  const words = line.trim().split(/\s+/).length;
  const readingMs = Math.max(words * 300, line.length * 52);
  return Math.max(MINIMUM_MS[kind], 600 + readingMs);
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

const shortName = (name: string) =>
  name.startsWith("The ") ? name : name.split(" ")[0];

const entrance = (
  warrior: MountainWarrior,
  corner: Corner,
  round: number,
): Beat => {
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
  const short = shortName(name);
  const { name: item, companion, shield, rune } = signature;
  // Rotate through real equipment. Older archives may have only a primary item.
  const options: Beat[] = [];
  if (signature.part === "weapon") {
    const escort =
      companion === "Robo Dog"
        ? "The Robo Dog fetches a dumbbell. Nobody threw one."
        : `The ${companion} takes the best seat in the gym.`;
    options.push(
      motion(
        "strike",
        companion
          ? `${short} raises the ${item}. ${escort}`
          : `${short} swings the ${item}. The spotters take a step back.`,
      ),
    );
    options.push(
      motion(
        "flex",
        `${short} curls the ${item} one-handed. The crowd counts every rep.`,
      ),
    );
    options.push(
      motion("guard", `${short} grips the ${item}. Even the back row ducks.`),
    );
  }
  if (shield || signature.part === "shield") {
    options.push(
      motion(
        "guard",
        `${short} plants the ${shield ?? item}. The mountain flinches first.`,
      ),
    );
    options.push(
      motion(
        "strike",
        `${short} pounds the ${shield ?? item}. The bleachers stomp in time.`,
      ),
    );
  }
  if (rune || signature.part === "rune") {
    options.push(
      motion(
        "flex",
        `${short} calls on the ${rune ?? item}. Every barbell rises an inch.`,
      ),
    );
    options.push(
      motion(
        "guard",
        `The ${rune ?? item} glows. ${short} holds still. The ropes start shaking.`,
      ),
    );
  }
  if (companion || signature.part === "companion") {
    options.push(
      motion(
        "flex",
        `The ${companion ?? item} leads ${short} to the ring. Two sets of fans go wild.`,
      ),
    );
    options.push(
      motion(
        "guard",
        `${short} takes a stance. The ${companion ?? item} copies it perfectly.`,
      ),
    );
  }
  if (
    signature.part === "body" ||
    signature.part === "head" ||
    !options.length
  ) {
    options.push(
      motion(
        "flex",
        `${short} takes the stage. The front row unfurls a banner for “${item}”!`,
      ),
    );
    options.push(
      motion(
        "guard",
        `${short} squares up. A chant of “${item}!” shakes the rafters.`,
      ),
    );
  }
  return options[
    ((Number(warrior.tokenId) % 10 || 0) + round - 1) % options.length
  ];
};

type FightHistory = {
  round: number;
  previous?: BracketRound<MountainWarrior>;
};

// Single elimination gives each fighter exactly one parent match. Only mention
// the previous ledge, even when this replay comes from a completed archive.
const rivalry = (
  match: FoughtMatch,
  previous?: BracketRound<MountainWarrior>,
) => {
  const { first, second, index } = match;
  const a = shortName(first.name),
    b = shortName(second.name);
  if (
    "owner" in first &&
    "owner" in second &&
    first.owner &&
    first.owner === second.owner
  )
    return `Same wallet, opposite corners. ${a} and ${b} used to share a bench.`;
  const left = previous?.matches[2 * index],
    right = previous?.matches[2 * index + 1];
  if (left?.kind === "fought" && right?.kind === "fought")
    return `${a} beat ${shortName(left.loser.name)}. ${b} beat ${shortName(right.loser.name)}. Now they meet.`;
  if (left?.kind === "fought")
    return `${a} beat ${shortName(left.loser.name)} in the play-in. ${b} comes in fresh.`;
  if (right?.kind === "fought")
    return `${b} beat ${shortName(right.loser.name)} in the play-in. ${a} comes in fresh.`;
};
export const fightScript = (
  match: FoughtMatch,
  lines: FightLines,
  fates: FateLines,
  history: FightHistory = { round: 1 },
): Beat[] => {
  const bits = flavour(match.seed);
  const names = { first: match.first.name, second: match.second.name };
  const exchanges = 2 + take(bits, 0, 1);
  const used = new Set<number>();
  const beats: Beat[] = [
    { kind: "intro", line: `${names.first} versus ${names.second}!` },
    entrance(match.first, "first", history.round),
    entrance(match.second, "second", history.round),
  ];
  const story = rivalry(match, history.previous);
  if (story) beats.push({ kind: "rivalry", line: story });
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
