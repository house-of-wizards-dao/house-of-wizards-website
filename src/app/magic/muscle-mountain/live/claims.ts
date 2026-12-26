import type { SeasonBracket } from "@/lib/muscle-mountain/bracket";
import type { LiveEntrant, LiveEvent } from "@/lib/muscle-mountain/live-types";
import { results } from "@/lib/muscle-mountain/standing";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { fightLink, seasonLink } from "./share";

// Most Warriors claimed with one approval, so wallets that cap the size of a
// batch still accept it. A larger wallet claims in several approvals.
export const CLAIM_BATCH = 10;

// Whether the contract would hand this Warrior back to its owner now.
export const isClaimable = (event: LiveEvent, entrant: LiveEntrant) =>
  entrant.status === "freed" ||
  (entrant.status === "champion" && event.status === "finished") ||
  (entrant.status === "entered" && event.status === "aborted");

// What a wallet can be told without spoiling a fight it hasn't watched: how
// many Warriors it knows are ready, and whether any results are still unseen.
export const walletClaims = (
  event: LiveEvent,
  bracket: SeasonBracket<MountainWarrior> | null,
  owner: string,
  seen: ReadonlySet<string>,
) => {
  const base = seasonLink(event.seasonId);
  let ready = 0;
  let unseen = false;
  for (const entrant of event.entrants) {
    if (entrant.owner !== owner) continue;
    const hidden =
      bracket !== null &&
      results(bracket, entrant.tokenId).some(
        (r) => !seen.has(fightLink(base, r.round, r.matchIndex)),
      );
    if (hidden) unseen = true;
    else if (isClaimable(event, entrant)) ready++;
  }
  return { ready, unseen };
};
