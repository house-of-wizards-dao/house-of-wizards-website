import { warriorTraits } from "@/data/warriorTraits";
import { warriorsWithTraitsMap } from "@/data/warriorsWithTraitsMap";
import { EMPTY_TRAIT_ID } from "@/lib/trait-rarity";
import type { MountainWarrior } from "./warriors";

// Only the short labels travel with the roster. The catalog stays on the server.
const labels = new Map(warriorTraits.map((t) => [t.idx, t.displayName]));
const label = (id: number) =>
  id === EMPTY_TRAIT_ID ? undefined : labels.get(id)?.trim();
export const signatureFor = (id: string): MountainWarrior["signature"] => {
  const traits = warriorsWithTraitsMap[id];
  if (!traits) return;
  const companion = label(traits.companion);
  for (const part of [
    "weapon",
    "shield",
    "rune",
    "body",
    "head",
    "companion",
  ] as const) {
    const name = label(traits[part]);
    if (name)
      return {
        part,
        name,
        companion,
        shield: part === "shield" ? undefined : label(traits.shield),
        rune: part === "rune" ? undefined : label(traits.rune),
      };
  }
};
