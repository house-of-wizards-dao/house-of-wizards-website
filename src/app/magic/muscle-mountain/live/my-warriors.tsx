"use client";

import { useEffect, useMemo, useState } from "react";
import type { SeasonBracket } from "@/lib/muscle-mountain/bracket";
import type { LiveEntrant, LiveEvent } from "@/lib/muscle-mountain/live-types";
import {
  results,
  standing,
  type Result,
  type Standing,
} from "@/lib/muscle-mountain/standing";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { cn } from "@/lib/utils";
import { OddsLabel, Portrait, type Fate } from "../bracket-parts";
import { pixel } from "../pixel";
import { metalChrome } from "../styles";
import { clock } from "./clock";
import type { FightCue } from "./fight-night";

export type WatchFight = (cue: Omit<FightCue, "id">) => void;

type Mine = { entrant: LiveEntrant; standing: Standing; results: Result[] };

const ORDER: Record<Standing["kind"], number> = {
  champion: 0,
  drawn: 1,
  through: 2,
  entered: 3,
  refunded: 4,
  out: 5,
};

const portraitFate = (s: Standing): Fate => {
  switch (s.kind) {
    case "out":
      return s.fate === "fell"
        ? "fallen"
        : s.fate === "imprisoned"
          ? "jailed"
          : "out";
    case "entered":
    case "refunded":
      return "waiting";
    case "drawn":
    case "through":
    case "champion":
      return "climbing";
  }
};

const lostLine = (
  fate: Exclude<Result["outcome"], "won">,
  roundName: string,
  by: string,
) => {
  switch (fate) {
    case "fell":
      return `Burned in the ${roundName} after losing to ${by}.`;
    case "imprisoned":
      return `Dragged to the Forgotten Prison after losing to ${by} in the ${roundName}.`;
    case "freed":
      return `Lost to ${by} in the ${roundName} and walked away.`;
  }
};

const StandingText = ({
  entrant,
  standing: s,
  chainNow,
}: {
  entrant: LiveEntrant;
  standing: Standing;
  chainNow: number;
}) => {
  switch (s.kind) {
    case "entered":
      return <p>Signed up. Waiting for the bracket to be drawn.</p>;
    case "drawn":
      return (
        <>
          <p>
            <span className="text-[#f2efe8]">{s.roundName}</span> vs{" "}
            <span className="text-[#f2efe8]">{s.opponent.name}</span>
          </p>
          <p className="mt-1 text-[#ffd27a]">
            {s.startsAt === null
              ? "Fighting right now."
              : s.startsAt > chainNow
                ? `Fights in ${clock(s.startsAt - chainNow)}.`
                : "Waiting for the oracle to flip the coin."}
          </p>
          <p className={cn(pixel.pixelText, "mt-1 text-[11px] uppercase")}>
            If they lose:
            <OddsLabel {...s.odds} />
          </p>
        </>
      );
    case "through":
      return (
        <p>
          Through to the {s.nextRoundName}. The opponent is still being decided.
        </p>
      );
    case "champion":
      return (
        <p className="text-[#ffd27a]">
          Champion of Muscle Mountain. Insufferable forever.
        </p>
      );
    case "out":
      return (
        <p
          className={cn(
            s.fate === "fell" && "text-[#ff5a3c]",
            s.fate === "imprisoned" && "text-[#b9a7c9]",
          )}
        >
          {lostLine(s.fate, s.roundName, s.by.name)}
          {s.fate === "freed"
            ? entrant.status === "returned"
              ? " Back home."
              : " Can be claimed back."
            : null}
        </p>
      );
    case "refunded":
      return (
        <p>
          {s.claimed ? "Back home." : "The climb is off. Can be claimed back."}
        </p>
      );
  }
};

const recapLine = (name: string, result: Result) =>
  result.outcome === "won"
    ? `${name} beat ${result.opponent.name} in the ${result.roundName}.`
    : `${name}: ${lostLine(result.outcome, result.roundName, result.opponent.name)}`;

type Seen = Record<string, number>;

const seenKey = (seasonId: number, address: string) =>
  `muscle-mountain:seen:${seasonId}:${address}`;

const countsOf = (mine: readonly Mine[]): Seen =>
  Object.fromEntries(
    mine.map((m) => [m.entrant.tokenId, m.results.length] as const),
  );

const readSeen = (key: string): Seen | null => {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, number] => typeof entry[1] === "number",
      ),
    );
  } catch {
    return null;
  }
};

const writeSeen = (key: string, seen: Seen) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(seen));
  } catch {
    // Private mode or full storage: the recap just shows again next time.
  }
};

// Results since this wallet last dismissed the recap. A first visit records
// what is already known and shows nothing.
const Recap = ({
  mine,
  storageKey,
  onWatch,
}: {
  mine: readonly Mine[];
  storageKey: string;
  onWatch: WatchFight;
}) => {
  const [stored] = useState(() => readSeen(storageKey));
  const [seen, setSeen] = useState<Seen>(() => stored ?? countsOf(mine));
  useEffect(() => {
    if (!stored) writeSeen(storageKey, countsOf(mine));
    // Only the first visit is recorded here; dismissing records the rest.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const fresh = mine.flatMap((m) =>
    m.results
      .slice(seen[m.entrant.tokenId] ?? 0)
      .map((result) => ({ warrior: m.entrant, result })),
  );
  if (fresh.length === 0) return null;
  const dismiss = () => {
    const counts = countsOf(mine);
    writeSeen(storageKey, counts);
    setSeen(counts);
  };
  return (
    <div role="status" className={cn(pixel.frameGold, pixel.stone, "mt-5 p-4")}>
      <p className={cn(pixel.pixelText, "text-sm uppercase text-[#ffd27a]")}>
        While you were away
      </p>
      <ul className="mt-2 space-y-2 text-sm text-[#f2efe8]/85">
        {fresh.map(({ warrior, result }) => (
          <li
            key={`${warrior.tokenId}-${result.round}`}
            className="flex flex-wrap items-center gap-x-3 gap-y-1"
          >
            <span>{recapLine(warrior.name, result)}</span>
            <button
              type="button"
              className={pixel.button}
              onClick={() =>
                onWatch({ round: result.round, matchIndex: result.matchIndex })
              }
            >
              Watch
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className={cn(pixel.button, "mt-3")}
        onClick={dismiss}
      >
        Got it
      </button>
    </div>
  );
};

const WarriorRow = ({
  mine: { entrant, standing: s, results: done },
  chainNow,
  onWatch,
  onSelect,
}: {
  mine: Mine;
  chainNow: number;
  onWatch: WatchFight;
  onSelect: (tokenId: string) => void;
}) => {
  const last = done.at(-1);
  return (
    <li
      className={cn(
        s.kind === "champion" ? pixel.frameGold : pixel.frame,
        pixel.stone,
        "flex gap-4 p-4",
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(entrant.tokenId)}
        aria-label={`Open ${entrant.name}`}
        className="self-start"
      >
        <Portrait warrior={entrant} fate={portraitFate(s)} size="size-20" />
      </button>
      <div className="min-w-0 flex-1 text-sm text-[#f2efe8]/70">
        <p className={cn(pixel.pixelText, "truncate text-base text-[#f2efe8]")}>
          {entrant.name}{" "}
          <span className="text-[#f2efe8]/40">#{entrant.tokenId}</span>
        </p>
        <div className="mt-1">
          <StandingText entrant={entrant} standing={s} chainNow={chainNow} />
        </div>
        {last ? (
          <button
            type="button"
            className={cn(pixel.button, "mt-3")}
            onClick={() =>
              onWatch({ round: last.round, matchIndex: last.matchIndex })
            }
          >
            Watch {last.outcome === "won" ? "the last win" : "the last fight"}
          </button>
        ) : null}
      </div>
    </li>
  );
};

// The connected wallet's entrants, pinned at the top of the live page: where
// each stands, who it fights next and when, and what happened while away.
export const MyWarriors = ({
  event,
  bracket,
  chainNow,
  address,
  onConnect,
  onWatch,
  onSelect,
}: {
  event: LiveEvent;
  bracket: SeasonBracket<MountainWarrior> | null;
  chainNow: number;
  address: string | null;
  onConnect: () => void;
  onWatch: WatchFight;
  onSelect: (tokenId: string) => void;
}) => {
  const owner = address?.toLowerCase() ?? null;
  const mine = useMemo<Mine[]>(
    () =>
      owner === null
        ? []
        : event.entrants
            .filter((entrant) => entrant.owner === owner)
            .map((entrant) => ({
              entrant,
              standing: standing(event, bracket, entrant),
              results: bracket ? results(bracket, entrant.tokenId) : [],
            }))
            .sort((a, b) => ORDER[a.standing.kind] - ORDER[b.standing.kind]),
    [event, bracket, owner],
  );
  return (
    <section aria-labelledby="my-warriors" className="mt-16">
      <h2 id="my-warriors" className={`${metalChrome} text-4xl tracking-wide`}>
        My Warriors
      </h2>
      {owner === null ? (
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <p className="text-sm text-[#f2efe8]/60">
            Connect your wallet to follow the Warriors you entered.
          </p>
          <button type="button" className={pixel.button} onClick={onConnect}>
            Connect wallet
          </button>
        </div>
      ) : mine.length === 0 ? (
        <p className="mt-3 text-sm text-[#f2efe8]/60">
          None of this wallet&apos;s Warriors are on the mountain.
        </p>
      ) : (
        <>
          <Recap
            key={owner}
            mine={mine}
            storageKey={seenKey(event.seasonId, owner)}
            onWatch={onWatch}
          />
          <ul className="mt-5 grid gap-3 md:grid-cols-2">
            {mine.map((m) => (
              <WarriorRow
                key={m.entrant.tokenId}
                mine={m}
                chainNow={chainNow}
                onWatch={onWatch}
                onSelect={onSelect}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
};
