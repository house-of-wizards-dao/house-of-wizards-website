import type { LocalNftCollection } from "@/types/nft-metadata";

export const POSTER_COMPANION_COUNT = 24;

const tokenIdPattern = /^(0|[1-9]\d*)$/;

export const parseCompanionQuery = (
  raw: string | string[] | undefined,
): string[] => {
  const value = Array.isArray(raw) ? raw.join(",") : raw;
  if (!value) return [];
  return value.split(",").map((part) => part.trim()).filter(Boolean);
};

const uniqueKnownIds = (
  ids: readonly string[],
  tokenId: string,
  pool: ReadonlySet<string>,
) => {
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const id of ids) {
    if (!tokenIdPattern.test(id) || id === tokenId || !pool.has(id) || seen.has(id))
      continue;
    seen.add(id);
    kept.push(id);
    if (kept.length === POSTER_COMPANION_COUNT) break;
  }
  return kept;
};

const pickRandom = (
  pool: readonly string[],
  excluded: ReadonlySet<string>,
  count: number,
  random: () => number,
) => {
  const available = pool.filter((id) => !excluded.has(id));
  const picked: string[] = [];
  while (picked.length < count && available.length > 0) {
    const index = Math.floor(random() * available.length);
    const [id] = available.splice(index, 1);
    if (id) picked.push(id);
  }
  return picked;
};

export const completeCompanionIds = ({
  tokenId,
  supplied,
  pool,
  random,
}: {
  tokenId: string;
  supplied: readonly string[];
  pool: readonly string[];
  random: () => number;
}): string[] => {
  const known = new Set(pool);
  const kept = uniqueKnownIds(supplied, tokenId, known);
  const excluded = new Set([tokenId, ...kept]);
  return [
    ...kept,
    ...pickRandom(pool, excluded, POSTER_COMPANION_COUNT - kept.length, random),
  ];
};

export const chooseGalleryCompanionIds = ({
  tokenId,
  walletIds,
  random,
}: {
  tokenId: string;
  walletIds: readonly string[];
  random: () => number;
}): string[] => {
  const unique = [...new Set(walletIds)].filter(
    (id) => tokenIdPattern.test(id) && id !== tokenId,
  );
  if (unique.length <= POSTER_COMPANION_COUNT) return unique;
  return pickRandom(unique, new Set(), POSTER_COMPANION_COUNT, random);
};

export const posterPageHref = (
  collection: LocalNftCollection,
  tokenId: string,
  companions: readonly string[],
) => {
  const path = `/gallery/poster/${collection}/${tokenId}`;
  if (companions.length === 0) return path;
  return `${path}?companions=${companions.join(",")}`;
};
