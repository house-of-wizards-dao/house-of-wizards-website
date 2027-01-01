import {
  POSTER_TITLE_LINE_HEIGHT,
  POSTER_TITLE_SIZE,
  POSTER_TRAIT_OPACITY,
  POSTER_WIDTH,
  posterCompanionSlots,
  posterTitleMaxWidth,
  posterTraitDrawY,
  posterTraitPosition,
  wrapPosterTitle,
} from "./layout";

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
    Math.trunc(2048 / 2 - 732 / 1.9 - 60),
  );
  expect(rune.y).toBeGreaterThan(Math.trunc(2048 / 2 - 732 / 2));
});

it("places the warrior body label a bit right of center", () => {
  expect(posterTraitPosition("warriors", "body").x).toBeGreaterThan(
    Math.trunc(POSTER_WIDTH / 2 + 60),
  );
});
