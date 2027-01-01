import { posterTraitLabels } from "./labels";

it("uses the part name and skips an empty slot", () => {
  expect(
    posterTraitLabels("wizards", [
      { partKey: "head", displayName: "Djinn" },
      { partKey: "body", displayName: "Green Elven Cloak" },
      { partKey: "prop", displayName: "Crystal Ball" },
      { partKey: "rune", displayName: "Rune of Water" },
    ]),
  ).toEqual([
    { partKey: "prop", text: "Magical item" },
    { partKey: "head", text: "Head" },
    { partKey: "body", text: "Body" },
    { partKey: "rune", text: "Rune" },
  ]);
});

it("omits the soul undesirable trait", () => {
  expect(
    posterTraitLabels("souls", [
      { partKey: "head", displayName: "Skull" },
      { partKey: "undesirable", displayName: "An Undesirable Thing" },
    ]),
  ).toEqual([{ partKey: "head", text: "Head" }]);
});

it("uses warrior part names", () => {
  expect(
    posterTraitLabels("warriors", [
      { partKey: "weapon", displayName: "Axe" },
      { partKey: "companion", displayName: "Crow" },
    ]),
  ).toEqual([
    { partKey: "weapon", text: "Weapon" },
    { partKey: "companion", text: "Companion" },
  ]);
});
