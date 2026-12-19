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

export const tributeFor = ({ signature, tokenId }: MountainWarrior) => {
  if (signature?.companion)
    return `The ${signature.companion} still waits at the gate.`;
  if (!signature)
    return `The titan cut #${tokenId} into the stone with his own hands.`;
  return `The titan carved the ${signature.name} beside your name.`;
};
