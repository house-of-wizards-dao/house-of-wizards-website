import { liveBracket } from "./live-bracket";
import type { LiveEvent, LiveSnapshot } from "./live-types";

export const archiveFolder = (season: number) =>
  `/muscle-mountain/season-${season}`;

// A published Chronicle is a record of a settled draw. Wallet actions must
// always read the live contract separately, even after publication.
export const archiveEvent = (
  event: LiveSnapshot,
  season: number,
): LiveEvent => {
  if (
    event.status !== "finished" ||
    event.source !== "mainnet" ||
    event.contract.chainId !== 1 ||
    event.seasonId !== season ||
    event.roundWords.length !== event.totalRounds
  )
    throw new Error("Expected a finished mainnet season");
  const bracket = liveBracket(event);
  const champion = event.entrants.find(
    (w) => w.tokenId === bracket?.champion?.tokenId,
  );
  if (
    !bracket ||
    !champion ||
    !(champion.status === "champion" || champion.status === "returned") ||
    champion.roundOut !== 0 ||
    bracket.fallen.length !== event.fallen ||
    bracket.imprisoned.length !== event.imprisoned
  )
    throw new Error("The draw and the custody totals disagree");
  return {
    ...event,
    entrants: event.entrants.map((w) => ({
      ...w,
      imageUrl: `${archiveFolder(season)}/portraits/${w.tokenId}.png`,
    })),
  };
};
