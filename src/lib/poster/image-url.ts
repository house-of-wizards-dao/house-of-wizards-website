import type { LocalNftCollection } from "@/types/nft-metadata";

export const posterArtUrl = (
  collection: LocalNftCollection,
  tokenId: string,
) => `https://www.forgottenrunes.com/api/art/${collection}/${tokenId}/nobg.png`;
