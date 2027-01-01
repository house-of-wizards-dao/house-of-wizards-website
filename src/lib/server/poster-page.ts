import "server-only";
import { soulsWithTraitsMap } from "@/data/soulsWithTraitsMap";
import { warriorsWithTraitsMap } from "@/data/warriorsWithTraitsMap";
import { wizardsWithTraitsMap } from "@/data/wizardsWithTraitsMap";
import { getLocalNftTraits } from "@/data/localNftPreview";
import {
  completeCompanionIds,
  parseCompanionQuery,
} from "@/lib/poster/companions";
import { posterTraitLabels, type PosterTraitLabel } from "@/lib/poster/labels";
import {
  asLocalNftCollection,
  type LocalNftCollection,
} from "@/types/nft-metadata";

export type PosterPageData = {
  collection: LocalNftCollection;
  tokenId: string;
  labels: PosterTraitLabel[];
  companionIds: string[];
};

const poolFor = (collection: LocalNftCollection) =>
  Object.keys(
    collection === "wizards"
      ? wizardsWithTraitsMap
      : collection === "warriors"
        ? warriorsWithTraitsMap
        : soulsWithTraitsMap,
  );

export const getPosterPageData = (
  collectionParam: string,
  tokenId: string,
  companions: string | string[] | undefined,
): PosterPageData | null => {
  const collection = asLocalNftCollection(collectionParam);
  if (!collection || !/^(0|[1-9]\d*)$/.test(tokenId)) return null;
  if (!poolFor(collection).includes(tokenId)) return null;
  const traits = getLocalNftTraits(collection, tokenId);

  return {
    collection,
    tokenId,
    labels: posterTraitLabels(collection, traits),
    companionIds: completeCompanionIds({
      tokenId,
      supplied: parseCompanionQuery(companions),
      pool: poolFor(collection),
      random: Math.random,
    }),
  };
};
