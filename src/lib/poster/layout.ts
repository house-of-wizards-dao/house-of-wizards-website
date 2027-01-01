import type { LocalNftCollection } from "@/types/nft-metadata";

export const POSTER_WIDTH = 1332;
export const POSTER_HEIGHT = 2048;
export const POSTER_TITLE_SIZE = 104;
export const POSTER_TITLE_LINE_HEIGHT = 1.05;
export const POSTER_TRAIT_OPACITY = 0.48;

export const posterTitleMaxWidth = () => Math.trunc(POSTER_WIDTH / 2.1);

export const wrapPosterTitle = (
  title: string,
  maxWidth: number,
  measure: (text: string) => number,
) => {
  if (measure(title) <= maxWidth) return [title];
  const ofBreak = title.indexOf(" of ");
  if (ofBreak >= 0) {
    return [title.slice(0, ofBreak + 3), title.slice(ofBreak + 4)];
  }
  const words = title.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (!line || measure(next) <= maxWidth) {
      line = next;
      continue;
    }
    lines.push(line);
    line = word;
  }
  if (line) lines.push(line);
  return lines.length > 0 ? lines : [title];
};

export const posterTraitDrawY = (positionY: number, traitSize: number) =>
  positionY + traitSize;

export const POSTER_FEATURED_SIZE = Math.trunc(
  Math.min(POSTER_WIDTH * 0.55, POSTER_HEIGHT / 2),
);
export const POSTER_COMPANION_SIZE = Math.trunc(POSTER_FEATURED_SIZE / 3.8);
export const POSTER_X_PADDING = 60;
export const POSTER_Y_PADDING = 120;

const featuredSize = POSTER_FEATURED_SIZE;
const companionSize = POSTER_COMPANION_SIZE;
const xPadding = POSTER_X_PADDING;
const yPadding = POSTER_Y_PADDING;

const WARRIOR_WEAPON_LEFT = 190;
const WARRIOR_WEAPON_DOWN = 16;
const WARRIOR_RUNE_DOWN = 56;
const WARRIOR_BODY_RIGHT = 36;

export const posterCompanionSlots = () => {
  const slots: { x: number; y: number; size: number }[] = [];
  const ySpacing =
    Math.trunc(
      (POSTER_HEIGHT - 2 * yPadding - 8 * companionSize) / 7,
    ) + companionSize;
  let rowY = yPadding;
  for (let row = 0; row < 8; row += 1) {
    if (row === 0 || row === 7) {
      const xSpacing =
        Math.trunc(
          (POSTER_WIDTH - 2 * xPadding - 6 * companionSize) / 5,
        ) + companionSize;
      let rowX = xPadding;
      for (let column = 0; column < 6; column += 1) {
        slots.push({ x: rowX, y: rowY, size: companionSize });
        rowX += xSpacing;
      }
    } else {
      slots.push({ x: xPadding, y: rowY, size: companionSize });
      slots.push({
        x: POSTER_WIDTH - xPadding - companionSize,
        y: rowY,
        size: companionSize,
      });
    }
    rowY += ySpacing;
  }
  return slots;
};

export const posterTraitPosition = (
  collection: LocalNftCollection,
  partKey: string,
) => {
  const wizard = {
    prop: {
      x: xPadding + companionSize + xPadding,
      y: Math.trunc(POSTER_HEIGHT / 2 - featuredSize / 1.8),
    },
    head: {
      x: Math.trunc(POSTER_WIDTH - xPadding - companionSize - companionSize * 1.4),
      y: Math.trunc(POSTER_HEIGHT / 2 - featuredSize / 2 - xPadding),
    },
    familiar: {
      x: xPadding + companionSize + xPadding,
      y: Math.trunc(POSTER_HEIGHT / 2 + featuredSize / 2.2),
    },
    body: {
      x: Math.trunc(POSTER_WIDTH / 2 + xPadding),
      y: Math.trunc(POSTER_HEIGHT / 2 + featuredSize / 2.1),
    },
    rune: {
      x: Math.trunc(POSTER_WIDTH - xPadding - companionSize - companionSize / 1.2),
      y: Math.trunc(POSTER_HEIGHT / 2 + featuredSize / 3),
    },
  };
  const warrior = {
    weapon: {
      x: Math.trunc(POSTER_WIDTH / 2 - companionSize / 2) - WARRIOR_WEAPON_LEFT,
      y:
        Math.trunc(POSTER_HEIGHT / 2 - featuredSize / 1.9 - xPadding) +
        WARRIOR_WEAPON_DOWN,
    },
    head: {
      x: POSTER_WIDTH - xPadding - companionSize - companionSize,
      y: Math.trunc(POSTER_HEIGHT / 2 - featuredSize / 2),
    },
    companion: {
      x: xPadding + companionSize + xPadding,
      y: Math.trunc(POSTER_HEIGHT / 2 + featuredSize / 2.2),
    },
    body: {
      x: Math.trunc(POSTER_WIDTH / 2 + xPadding) + WARRIOR_BODY_RIGHT,
      y: Math.trunc(POSTER_HEIGHT / 2 + featuredSize / 2.1),
    },
    shield: {
      x: Math.trunc(POSTER_WIDTH - xPadding - companionSize - companionSize / 1.2),
      y: Math.trunc(POSTER_HEIGHT / 2 + featuredSize / 2.2),
    },
    rune: {
      x: xPadding + companionSize + xPadding,
      y: Math.trunc(POSTER_HEIGHT / 2 - featuredSize / 2) + WARRIOR_RUNE_DOWN,
    },
  };
  const positions = collection === "warriors" ? warrior : wizard;
  const position = positions[partKey as keyof typeof positions];
  if (!position) throw new Error(`Unknown poster part ${partKey}`);
  return position;
};
