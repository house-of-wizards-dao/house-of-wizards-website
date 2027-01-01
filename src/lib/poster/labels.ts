import type { LocalNftCollection } from "@/types/nft-metadata";

export type PosterTraitLabel = {
  partKey: string;
  text: string;
};

const posterParts: Record<LocalNftCollection, readonly string[]> = {
  wizards: ["prop", "head", "familiar", "body", "rune"],
  souls: ["prop", "head", "familiar", "body", "rune"],
  warriors: ["weapon", "head", "companion", "body", "shield", "rune"],
};

const posterPartNames: Record<string, string> = {
  prop: "Magical item",
  head: "Head",
  familiar: "Familiar",
  body: "Body",
  rune: "Rune",
  weapon: "Weapon",
  companion: "Companion",
  shield: "Shield",
};

export const posterTraitLabels = (
  collection: LocalNftCollection,
  traits: readonly { partKey: string; displayName: string }[],
): PosterTraitLabel[] => {
  const present = new Set(traits.map((trait) => trait.partKey));
  return posterParts[collection].flatMap((partKey) => {
    const text = posterPartNames[partKey];
    return present.has(partKey) && text ? [{ partKey, text }] : [];
  });
};
