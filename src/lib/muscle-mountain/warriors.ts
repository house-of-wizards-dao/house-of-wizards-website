import type { Address } from "viem";

export type EntryPermission =
  | { kind: "holder"; approval: "none" | "token" | "collection" }
  | { kind: "operator"; holder: Address }
  | { kind: "delegate"; holder: Address; approved: boolean };

export type WalletWarrior = MountainWarrior & { entry?: EntryPermission };

export type MountainWarrior = {
  tokenId: string;
  name: string;
  imageUrl: string;
  signature?: {
    part: "weapon" | "shield" | "rune" | "body" | "head" | "companion";
    name: string;
    companion?: string;
    shield?: string;
    rune?: string;
  };
};

export const tributeFor = ({ signature, tokenId, name }: MountainWarrior) => {
  if (signature?.companion) {
    const companion = signature.companion;
    return [
      `The ${companion} still waits for ${name} at the gate.`,
      `The ${companion} keeps watch beside the stone of ${name}.`,
      `When the crowd calls for ${name}, the ${companion} answers.`,
    ][Number(tokenId) % 3];
  }
  if (!signature)
    return `The titan cut #${tokenId} into the stone with his own hands.`;
  if (signature.part === "body" || signature.part === "head")
    return `The titan carved a portrait of ${name} into the summit.`;
  if (signature.part === "rune")
    return `The ${signature.name} still glows where ${name} fell.`;
  return `The titan carved the ${signature.name} beside the name of ${name}.`;
};
