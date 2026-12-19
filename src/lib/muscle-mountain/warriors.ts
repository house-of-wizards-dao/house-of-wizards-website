export type MountainWarrior = {
  tokenId: string;
  name: string;
  imageUrl: string;
  signature?: {
    part: "weapon" | "shield" | "rune" | "body" | "head" | "companion";
    name: string;
    companion?: string;
  };
};

export const tributeFor = ({ signature }: MountainWarrior) =>
  signature?.companion
    ? `The ${signature.companion} still waits at the gate.`
    : "The last step is silent. Your name stays on the mountain.";
