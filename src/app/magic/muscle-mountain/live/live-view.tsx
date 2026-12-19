"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { liveBracket, warriorPath } from "@/lib/muscle-mountain/live-bracket";
import type { LiveEvent, LiveSnapshot } from "@/lib/muscle-mountain/live-types";
import { roundName, type BracketRound } from "@/lib/muscle-mountain/bracket";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { cn } from "@/lib/utils";
import {
  FightFeed,
  MatchTile,
  OddsLabel,
  Portrait,
  Summit,
} from "../bracket-parts";
import type { FateLines, FightLines, MemorialLines } from "../lore";
import { BracketTree } from "./bracket-tree";
import { FightNight, type FightCue } from "./fight-night";
import { Memorial } from "./memorial";
import { MyWarriorsEntry } from "./my-warriors-entry";
import { UpNext } from "./up-next";
import type { WatchFight } from "./my-warriors";
import { WarriorCard } from "./warrior-card";
import { clock } from "./clock";
import { pixel } from "../pixel";
import { metalChrome } from "../styles";

const POLL_MS = 8000;
const PAGE = 60;
const FEED = 30;

// Poll the shared snapshot and keep a chain clock for countdowns. The local
// demo chain jumps ahead in time, so countdowns follow chain time, not ours.
const useLiveSnapshot = (season?: number) => {
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null);
  const [failed, setFailed] = useState(false);
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(() => Date.now() / 1000);

  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch(
          season
            ? `/api/muscle-mountain/live?season=${season}`
            : "/api/muscle-mountain/live",
          {
            cache: "no-store",
          },
        );
        if (!response.ok) throw new Error(String(response.status));
        const next = (await response.json()) as LiveSnapshot;
        if (!active) return;
        setSnapshot(next);
        setFailed(false);
        if (next.status !== "unscheduled")
          setOffset(next.chainTime - Date.now() / 1000);
      } catch {
        if (active) setFailed(true);
      }
    };
    void load();
    const poll = setInterval(load, POLL_MS);
    const tick = setInterval(() => setNow(Date.now() / 1000), 1000);
    return () => {
      active = false;
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [version, season]);

  return { snapshot, failed, chainNow: now + offset, refresh };
};

const LivePill = () => (
  <span
    className={cn(
      pixel.frameHot,
      pixel.pixelText,
      "inline-flex items-center gap-2 bg-[#8a1a22] px-3 py-1 text-sm font-bold uppercase text-[#fff3c4]",
    )}
  >
    <span aria-hidden className="size-2 animate-pulse bg-[#ff5a3c]" />
    Live
  </span>
);

const Headline = ({
  title,
  detail,
  live,
}: {
  title: string;
  detail: string;
  live?: boolean;
}) => (
  <div className="text-center">
    {live ? <LivePill /> : null}
    <h2 className={`${metalChrome} mt-4 text-5xl tracking-wide sm:text-6xl`}>
      {title}
    </h2>
    <p
      role="status"
      className={cn(pixel.pixelText, "mt-3 text-lg text-[#f2efe8]/80")}
    >
      {detail}
    </p>
  </div>
);

const Stats = ({ event }: { event: LiveEvent }) => {
  const count = (test: (e: LiveEvent["entrants"][number]) => boolean) =>
    event.entrants.filter(test).length.toLocaleString("en-US");
  const tiles = [
    { label: "Entered", value: event.entrants.length.toLocaleString("en-US") },
    {
      label: "Still climbing",
      value: count((e) => e.status === "entered" || e.status === "champion"),
    },
    {
      label: "Burned",
      value: count((e) => e.status === "fallen"),
      tone: "text-[#ff5a3c]",
    },
    {
      label: "Imprisoned",
      value: count((e) => e.status === "imprisoned"),
      tone: "text-[#b9a7c9]",
    },
    {
      label: "Walked away",
      value: count(
        (e) =>
          e.status === "freed" || (e.status === "returned" && e.roundOut > 0),
      ),
    },
  ];
  return (
    <dl className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-5">
      {tiles.map((tile) => (
        <div
          key={tile.label}
          className={cn(pixel.frame, pixel.stone, "p-4 text-center")}
        >
          <dt
            className={cn(
              pixel.pixelText,
              "text-xs uppercase text-[#f2efe8]/65",
            )}
          >
            {tile.label}
          </dt>
          <dd
            className={cn(
              pixel.pixelText,
              "mt-1 text-4xl font-bold tabular-nums [text-shadow:3px_3px_0_#000]",
              tile.tone,
            )}
          >
            {tile.value}
          </dd>
        </div>
      ))}
    </dl>
  );
};

const FindWarrior = ({
  entrants,
  onSelect,
}: {
  entrants: readonly MountainWarrior[];
  onSelect: (tokenId: string) => void;
}) => {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const matches =
    term.length === 0
      ? []
      : entrants
          .filter(
            (w) =>
              w.tokenId === term.replace(/^#/, "") ||
              w.name.toLowerCase().includes(term),
          )
          .slice(0, 6);
  return (
    <section aria-labelledby="find-warrior" className="mt-16">
      <h2 id="find-warrior" className={`${metalChrome} text-4xl tracking-wide`}>
        Find your Warrior
      </h2>
      <p className="mt-2 text-sm text-[#f2efe8]/55">
        Search here, or click any Warrior in the bracket.
      </p>
      <label className="mt-4 block max-w-md">
        <span className="sr-only">Warrior name or number</span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Name or token number, e.g. 1337"
          className={cn(
            pixel.frame,
            pixel.pixelText,
            "w-full bg-[#0d0709] px-4 py-3 text-[#f2efe8] placeholder:text-[#f2efe8]/35 focus:outline-none focus:[--rim:#ff5a3c]",
          )}
        />
      </label>
      {matches.length > 0 ? (
        <ul
          className={cn(
            pixel.frame,
            pixel.stone,
            "mt-3 max-w-md divide-y divide-[#0b0507]",
          )}
        >
          {matches.map((w) => (
            <li key={w.tokenId}>
              <button
                type="button"
                onClick={() => onSelect(w.tokenId)}
                className={cn(
                  pixel.pixelText,
                  "flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-[#ff5a3c]/15",
                )}
              >
                <Portrait warrior={w} fate="waiting" size="size-14" />
                <span>
                  {w.name}{" "}
                  <span className="text-[#f2efe8]/45">#{w.tokenId}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {term.length > 0 && matches.length === 0 ? (
        <p className="mt-3 text-sm text-[#f2efe8]/55">
          No entered Warrior matches that.
        </p>
      ) : null}
    </section>
  );
};

const RoundBoard = ({
  rounds,
  totalRounds,
  current,
  onSelect,
}: {
  onSelect: (tokenId: string) => void;
  rounds: readonly BracketRound<MountainWarrior>[];
  totalRounds: number;
  current: number;
}) => {
  const [picked, setPicked] = useState<number | null>(null);
  const [shown, setShown] = useState(PAGE);
  const selected = picked ?? current;
  const round = rounds.find((r) => r.round === selected);
  return (
    <section aria-labelledby="the-ledges" className="mt-16">
      <h2 id="the-ledges" className={`${metalChrome} text-4xl tracking-wide`}>
        The ledges
      </h2>
      <div
        role="tablist"
        aria-label="Rounds"
        className="mt-4 flex flex-wrap gap-1"
      >
        {Array.from({ length: totalRounds }, (_, index) => index + 1).map(
          (number) => {
            const known = rounds.some((r) => r.round === number);
            return (
              <button
                key={number}
                type="button"
                role="tab"
                aria-selected={number === selected}
                disabled={!known}
                onClick={() => {
                  setPicked(number);
                  setShown(PAGE);
                }}
                className={number === selected ? pixel.buttonOn : pixel.button}
              >
                {roundName(totalRounds, number)}
              </button>
            );
          },
        )}
      </div>
      {round ? (
        <div className="mt-5">
          <p
            className={cn(
              pixel.pixelText,
              "text-xs uppercase text-[#f2efe8]/65",
            )}
          >
            {round.matches.length.toLocaleString("en-US")} matches
            <OddsLabel {...round} />
          </p>
          <ol className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-3">
            {round.matches.slice(0, shown).map((match) => (
              <MatchTile key={match.index} match={match} onSelect={onSelect} />
            ))}
          </ol>
          {round.matches.length > shown ? (
            <button
              type="button"
              onClick={() => setShown((n) => n + PAGE)}
              className={cn(pixel.button, "mt-4")}
            >
              Show more (
              {(round.matches.length - shown).toLocaleString("en-US")} left)
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
};

const RecentEntrants = ({ event }: { event: LiveEvent }) => (
  <section aria-labelledby="latest-entries" className="mt-16">
    <h2 id="latest-entries" className={`${metalChrome} text-4xl tracking-wide`}>
      Latest to sign up
    </h2>
    <ul className="mt-4 flex flex-wrap gap-2">
      {event.entrants
        .slice(-24)
        .reverse()
        .map((w) => (
          <li key={w.tokenId}>
            <Portrait warrior={w} fate="waiting" />
          </li>
        ))}
    </ul>
  </section>
);

const EventView = ({
  event,
  chainNow,
  fates,
  fight,
  memorial,
  onChanged,
}: {
  event: LiveEvent;
  chainNow: number;
  fates: FateLines;
  fight: FightLines;
  memorial: MemorialLines;
  onChanged: () => void;
}) => {
  const bracket = useMemo(() => liveBracket(event), [event]);
  const [selected, setSelected] = useState<string | null>(null);
  const close = useCallback(() => setSelected(null), []);
  const [cue, setCue] = useState<FightCue | null>(null);
  const watch = useCallback<WatchFight>((fight) => {
    setCue((last) => ({ ...fight, id: (last?.id ?? 0) + 1 }));
    document
      .getElementById("fight-night")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);
  const selectedPath =
    bracket && selected ? warriorPath(bracket, selected) : null;
  const name = roundName(event.totalRounds, event.round);
  const currentRound = bracket?.rounds.find((r) => r.round === event.round);
  const fought =
    currentRound?.matches.filter((m) => m.kind !== "bye").length ?? 0;
  const settled =
    currentRound?.matches.filter((m) => m.kind === "fought").length ?? 0;
  const latest = bracket
    ? [...bracket.rounds]
        .reverse()
        .find((r) => r.matches.some((m) => m.kind === "fought"))
    : undefined;
  const latestFought = latest
    ? latest.matches
        .filter((m) => m.kind === "fought")
        .slice(-FEED)
        .reverse()
    : [];

  const headline = (() => {
    switch (event.status) {
      case "signup":
        return {
          title: "Sign-ups are open",
          detail:
            event.signupEnd === 0
              ? `${event.entrants.length.toLocaleString("en-US")} of ${event.minEntrants} Warriors entered. Once ${event.minEntrants} are in, the gate closes a day later.`
              : `${event.entrants.length.toLocaleString("en-US")} Warriors entered. Last call: the gate closes in ${clock(Math.max(0, event.signupEnd - chainNow))}.`,
          live: true,
        };
      case "seeding":
        return {
          title: "Drawing the bracket",
          detail: "The oracle is shuffling the field. No peeking.",
          live: true,
        };
      case "running":
        return {
          title: name,
          detail: event.randomnessReady
            ? `Round ${event.round} of ${event.totalRounds}: ${settled} of ${fought} fights settled.`
            : event.nextRoundAt > chainNow
              ? `Round ${event.round} of ${event.totalRounds} starts in ${clock(event.nextRoundAt - chainNow)}.`
              : `Round ${event.round} of ${event.totalRounds}: waiting for the oracle to flip the coins.`,
          live: true,
        };
      case "finished":
        return {
          title: "We have a champion",
          detail: `${event.fallen} burned, ${event.imprisoned} imprisoned, one insufferable winner.`,
        };
      case "aborted":
        return {
          title: "Event aborted",
          detail:
            "The climb was stopped. Every Warrior still on the mountain can be claimed back.",
        };
    }
  })();

  return (
    <>
      <Headline {...headline} />
      {event.seasonId > 1 && (
        <p className="mt-4 text-center text-sm">
          <a
            className="underline text-[#ffd27a]"
            href={`?season=${event.seasonId - 1}`}
          >
            Earlier claims · Season {event.seasonId - 1}
          </a>
        </p>
      )}
      {event.status === "finished" && bracket?.champion ? (
        <div className="mt-10">
          <Summit champion={bracket.champion} />
        </div>
      ) : null}
      <Stats event={event} />
      <MyWarriorsEntry
        event={event}
        bracket={bracket}
        chainNow={chainNow}
        onWatch={watch}
        onSelect={setSelected}
        onChanged={onChanged}
      />
      {event.status === "signup" ? <RecentEntrants event={event} /> : null}
      {bracket ? (
        <>
          <FightNight
            rounds={bracket.rounds}
            cue={cue}
            lines={fight}
            fates={fates}
            onSelect={setSelected}
          />
          <UpNext
            event={event}
            bracket={bracket}
            chainNow={chainNow}
            lines={fight.tape}
            onSelect={setSelected}
          />
          <FindWarrior entrants={event.entrants} onSelect={setSelected} />
          <BracketTree
            bracket={bracket}
            selected={selected}
            onSelect={setSelected}
          />
          <Memorial event={event} lines={memorial} onSelect={setSelected} />
          <RoundBoard
            key={event.round}
            rounds={bracket.rounds}
            totalRounds={event.totalRounds}
            current={bracket.rounds.at(-1)?.round ?? 1}
            onSelect={setSelected}
          />
          {latest && latestFought.length > 0 ? (
            <FightFeed
              round={{ ...latest, matches: latestFought }}
              fates={fates}
            />
          ) : null}
        </>
      ) : null}
      {selectedPath ? (
        <WarriorCard
          path={selectedPath}
          totalRounds={event.totalRounds}
          onClose={close}
          onSelect={setSelected}
        />
      ) : null}
    </>
  );
};

export const LiveView = ({
  season,
  fates,
  fight,
  memorial,
}: {
  season?: number;
  fates: FateLines;
  fight: FightLines;
  memorial: MemorialLines;
}) => {
  const { snapshot, failed, chainNow, refresh } = useLiveSnapshot(season);
  if (!snapshot)
    return (
      <p role="status" className="text-center text-[#f2efe8]/60">
        {failed
          ? "The mountain is not answering. Retrying…"
          : "Climbing up to look…"}
      </p>
    );
  return (
    <>
      {season && (
        <p className="mb-4 text-center">
          Season {season} ·{" "}
          <a href="/magic/muscle-mountain/live" className="underline">
            Return to current event
          </a>
        </p>
      )}
      {failed ? (
        <p className="mb-6 text-center text-sm text-[#ff5a3c]">
          Lost contact with the mountain; showing the last update.
        </p>
      ) : null}
      {snapshot.status === "unscheduled" ? (
        <Headline
          title="The gate is still shut"
          detail="The mountain hasn't opened its gym yet. Check back soon."
        />
      ) : (
        <EventView
          key={`${snapshot.contract.mountain}:${snapshot.seasonId}`}
          event={snapshot}
          chainNow={chainNow}
          fates={fates}
          fight={fight}
          memorial={memorial}
          onChanged={refresh}
        />
      )}
    </>
  );
};
