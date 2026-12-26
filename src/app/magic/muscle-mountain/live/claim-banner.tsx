"use client";

import { useMemo, useSyncExternalStore } from "react";
import { liveBracket } from "@/lib/muscle-mountain/live-bracket";
import type { LiveEvent } from "@/lib/muscle-mountain/live-types";
import { cn } from "@/lib/utils";
import { pixel } from "../pixel";
import { walletClaims } from "./claims";
import {
  parseWatched,
  replayScope,
  storedWatched,
  subscribeWatched,
} from "./replay-progress";
import { seasonLink } from "./share";

// Reminds a connected wallet that its Warriors don't come home by themselves.
// `news` also points to unwatched fights, without saying how they went.
export const ClaimBanner = ({
  event,
  address,
  news = false,
}: {
  event: LiveEvent;
  address: string;
  news?: boolean;
}) => {
  const owner = address.toLowerCase();
  const key = replayScope(event) + ":" + owner;
  const stored = useSyncExternalStore(
    subscribeWatched,
    () => storedWatched(key),
    () => null,
  );
  const { ready, unseen } = useMemo(
    () => walletClaims(event, liveBracket(event), owner, parseWatched(stored)),
    [event, owner, stored],
  );
  if (!ready && !(news && unseen)) return null;
  return (
    // The pixel frame sets its own margin, so the spacing goes outside it.
    <aside aria-label="Your Warriors" className="mx-auto max-w-3xl py-6">
      <div
        className={cn(
          pixel.frameGold,
          pixel.stone,
          "flex flex-wrap items-center justify-center gap-x-5 gap-y-3 p-4 text-center",
        )}
      >
        <p className="text-pretty text-[#ffd27a]">
          {ready
            ? `${ready === 1 ? "1 of your Warriors is" : `${ready} of your Warriors are`} waiting to come home.`
            : "Your Warriors have fought since you last looked."}
        </p>
        <a
          className={pixel.buttonOn}
          href={`/magic/muscle-mountain/live${seasonLink(event.seasonId)}&mine=1`}
        >
          {ready ? "Bring them home" : "See how they did"}
        </a>
      </div>
    </aside>
  );
};
