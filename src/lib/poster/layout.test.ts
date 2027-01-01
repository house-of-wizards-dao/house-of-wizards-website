import {
  POSTER_COMPANION_SIZE,
  POSTER_HEIGHT,
  POSTER_TITLE_LINE_HEIGHT,
  POSTER_TITLE_SIZE,
  POSTER_TRAIT_OPACITY,
  POSTER_WIDTH,
  POSTER_X_PADDING,
  POSTER_Y_PADDING,
  posterCompanionSlots,
  posterTitleMaxWidth,
  posterTraitDrawY,
  posterTraitPosition,
  wrapPosterTitle,
} from "./layout";

it("places 26 companions in a 9-row frame", () => {
  const slots = posterCompanionSlots();
  expect(slots).toHaveLength(26);

  const rows = new Map<number, typeof slots>();
  for (const slot of slots) {
    const row = rows.get(slot.y) ?? [];
    row.push(slot);
    rows.set(slot.y, row);
  }

  const rowYs = [...rows.keys()].sort((a, b) => a - b);
  expect(rowYs).toHaveLength(9);
  expect(rows.get(rowYs[0] ?? -1)).toHaveLength(6);
  expect(rows.get(rowYs[8] ?? -1)).toHaveLength(6);
  for (const y of rowYs.slice(1, 8)) {
    expect(rows.get(y)).toHaveLength(2);
  }
});

it("uses the outward companion frame padding", () => {
  expect(POSTER_X_PADDING).toBe(55);
  expect(POSTER_Y_PADDING).toBe(112);
});

it("spaces the side companions close to the top-row gaps", () => {
  const slots = posterCompanionSlots();
  const top = slots.filter((slot) => slot.y === POSTER_Y_PADDING);
  const left = slots.filter((slot) => slot.x === POSTER_X_PADDING);
  expect(top).toHaveLength(6);
  expect(left).toHaveLength(9);

  const firstTop = top[0];
  const secondTop = top[1];
  const firstLeft = left[0];
  const secondLeft = left[1];
  expect(firstTop).toBeDefined();
  expect(secondTop).toBeDefined();
  expect(firstLeft).toBeDefined();
  expect(secondLeft).toBeDefined();
  if (!firstTop || !secondTop || !firstLeft || !secondLeft) return;

  const horizontalGap = secondTop.x - (firstTop.x + firstTop.size);
  const verticalGap = secondLeft.y - (firstLeft.y + firstLeft.size);
  expect(horizontalGap).toBe(14);
  expect(verticalGap).toBe(12);
  expect(Math.abs(verticalGap - horizontalGap)).toBeLessThanOrEqual(2);

  const lastLeft = left[8];
  expect(lastLeft).toBeDefined();
  if (!lastLeft) return;
  expect(firstLeft.y).toBe(POSTER_Y_PADDING);
  expect(POSTER_HEIGHT - (lastLeft.y + lastLeft.size)).toBe(POSTER_Y_PADDING);
  expect(firstLeft.size).toBe(POSTER_COMPANION_SIZE);
});

it("keeps the title inside the gap between the side companions", () => {
  const slots = posterCompanionSlots();
  const left = slots[6];
  const right = slots[7];
  expect(left).toBeDefined();
  expect(right).toBeDefined();
  if (!left || !right) return;

  const gap = right.x - (left.x + left.size);
  expect(posterTitleMaxWidth()).toBeLessThan(gap);
  expect(posterTitleMaxWidth()).toBe(Math.trunc(POSTER_WIDTH / 2.1));
});

it("wraps a wide title onto two lines at the full title size", () => {
  const measure = (text: string) =>
    ({
      "Anatomy of a Warrior": 886,
      "Anatomy of a": 543,
      "Anatomy of": 470,
      "a Warrior": 399,
      Warrior: 326,
      "Anatomy of a Soul": 722,
    })[text] ?? text.length * 40;
  expect(wrapPosterTitle("Anatomy of a Warrior", 634, measure)).toEqual([
    "Anatomy of",
    "a Warrior",
  ]);
  expect(wrapPosterTitle("Anatomy of a Soul", 900, measure)).toEqual([
    "Anatomy of a Soul",
  ]);
});

it("draws trait labels one line below the bot paste position", () => {
  expect(posterTraitDrawY(658, 37)).toBe(695);
});

it("uses a larger title with tighter line spacing", () => {
  expect(POSTER_TITLE_SIZE).toBeGreaterThan(Math.trunc(POSTER_WIDTH / 16));
  expect(POSTER_TITLE_LINE_HEIGHT).toBeLessThan(1.4);
  expect(POSTER_TITLE_SIZE * POSTER_TITLE_LINE_HEIGHT * 2).toBeLessThan(240);
});

it("dims trait names below the bot label opacity", () => {
  expect(POSTER_TRAIT_OPACITY).toBeLessThan(0.62);
  expect(POSTER_TRAIT_OPACITY).toBeGreaterThanOrEqual(0.45);
});

it("places warrior weapon lower and left, and warrior rune lower", () => {
  const weapon = posterTraitPosition("warriors", "weapon");
  const rune = posterTraitPosition("warriors", "rune");
  expect(weapon.x).toBeLessThan(Math.trunc(POSTER_WIDTH / 2 - 192 / 2));
  expect(weapon.y).toBeGreaterThan(
    Math.trunc(2048 / 2 - 732 / 1.9 - POSTER_X_PADDING),
  );
  expect(rune.y).toBeGreaterThan(Math.trunc(2048 / 2 - 732 / 2));
});

it("places the warrior body label a bit right of center", () => {
  expect(posterTraitPosition("warriors", "body").x).toBeGreaterThan(
    Math.trunc(POSTER_WIDTH / 2 + POSTER_X_PADDING),
  );
});
