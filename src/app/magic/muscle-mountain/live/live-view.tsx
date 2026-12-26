"use client";

import { useCallback, useMemo, useState } from "react";
import { dateLabel, signupOpen, gateMessage } from "@/lib/muscle-mountain/gate";
import { liveBracket, warriorPath } from "@/lib/muscle-mountain/live-bracket";
import type { LiveEvent } from "@/lib/muscle-mountain/live-types";
import {
  PLAY_IN_BREAK_MINUTES,
  roundName,
  type BracketRound,
} from "@/lib/muscle-mountain/bracket";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { cn } from "@/lib/utils";
import { FightFeed, MatchTile, OddsLabel, Portrait } from "../bracket-parts";
import type { FateLines, FightLines, MemorialLines } from "../lore";
import { BracketTree } from "./bracket-tree";
import { FightNight, type FightCue } from "./fight-night";
import { Chronicle } from "./chronicle";
import { ClaimReminder, LiveClaimReminder } from "./claim-reminder";
import { Memorial } from "./memorial";
import { MyWarriorsEntry } from "./my-warriors-entry";
import { UpNext } from "./up-next";
import type { WatchFight } from "./my-warriors";
import { WarriorCard } from "./warrior-card";
import { clock } from "./clock";
import { pixel } from "../pixel";
import { metalChrome } from "../styles";

import { replayScope } from "./replay-progress";
import { fightLink, seasonLink } from "./share";
import { useFavorites } from "./favorites";
import { useLiveSnapshot } from "./use-live-snapshot";
const PAGE = 60;
const FEED = 30;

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
    <section
      aria-labelledby="find-warrior"
      className="mx-auto mt-4 w-full max-w-md text-center"
    >
      <h2 id="find-warrior" className={`${metalChrome} text-4xl tracking-wide`}>
        Find a Warrior
      </h2>
      <p className="mt-2 text-sm text-[#f2efe8]/75">
        No wallet needed to watch or follow.
      </p>
      <label className="mt-2 block max-w-md">
        <span className="sr-only">Warrior name or number</span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Name or number, e.g. #1337"
          className={cn(
            pixel.frame,
            pixel.pixelText,
            "w-full bg-[#0d0709] px-4 py-3 text-[#f2efe8] placeholder:text-[#f2efe8]/70 focus:outline-none focus:[--rim:#ff5a3c]",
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
          No Warrior matches that name or number.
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
  const fights =
    round?.matches.filter((match) => match.kind !== "bye").length ?? 0;
  const byes = (round?.matches.length ?? 0) - fights;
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
            const known = rounds.find((r) => r.round === number);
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
                {known?.name ?? roundName(totalRounds, number)}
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
            {fights.toLocaleString("en-US")} {fights === 1 ? "fight" : "fights"}
            {byes > 0 &&
              ` · ${byes.toLocaleString("en-US")} ${byes === 1 ? "bye" : "byes"}`}
            {" · Loser’s odds"}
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

type View = {
  archived?: boolean;
  mine?: boolean;
  replay?: string;
  warrior?: string;
  results: boolean;
};

export const EventView = ({
  view,
  event,
  chainNow,
  fates,
  fight,
  memorial,
  onChanged,
}: {
  view: View;
  event: LiveEvent;
  chainNow: number;
  fates: FateLines;
  fight: FightLines;
  memorial: MemorialLines;
  onChanged: () => void;
}) => {
  const bracket = useMemo(() => liveBracket(event), [event]);
  const base = seasonLink(event.seasonId, view.archived);
  const favorites = useFavorites(event);
  const [selected, select] = useState<string | null>(view.warrior ?? null);
  const setSelected = useCallback(
    (id: string | null) => {
      select(id);
      window.history.replaceState(
        null,
        "",
        id
          ? base + "&warrior=" + id
          : base + (view.results ? "&results=1" : ""),
      );
    },
    [base, view.results],
  );
  const close = useCallback(() => setSelected(null), [setSelected]);
  const [cue, setCue] = useState<FightCue | null>(null);
  const watch = useCallback<WatchFight>((fight) => {
    setCue((last) => ({ ...fight, id: (last?.id ?? 0) + 1 }));
    document
      .getElementById("fight-night")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);
  const registered =
    selected && !bracket
      ? event.entrants.find((w) => w.tokenId === selected)
      : undefined;
  const selectedPath = registered
    ? { warrior: registered, steps: [] }
    : bracket && selected
      ? warriorPath(bracket, selected)
      : null;
  const registration =
    registered && event.status !== "aborted"
      ? signupOpen(event, chainNow)
        ? event.signupEnd
          ? "Locked in: every entry is final. The gate closes " +
            dateLabel(event.signupEnd) +
            "."
          : "The owner can withdraw this Warrior until " +
            event.minEntrants +
            " Warriors have entered. Then every entry is final."
        : "The gate has closed. Waiting for the draw."
      : undefined;

  const context = bracket
    ? {
        bracket,
        base,
        favorites,
        scope: view.archived ? undefined : replayScope(event),
      }
    : undefined;
  if (view.replay) {
    const [number, index] = view.replay.split("-").map(Number);
    const round = bracket?.rounds.find((r) => r.round === number);
    const match = round?.matches.find(
      (m) => m.index === index && m.kind === "fought",
    );
    return (
      <>
        <div className="flex justify-center">
          <a className={pixel.button} href={base + "&results=1"}>
            {view.archived ? "Show the Chronicle" : "Show results and claims"}
          </a>
        </div>
        {round && match ? (
          <FightNight
            context={context}
            single
            base={base}
            rounds={[{ ...round, matches: [match] }]}
            lines={fight}
            fates={fates}
          />
        ) : (
          <p role="status" className="mt-8 text-center">
            This fight isn’t available to replay yet.
          </p>
        )}
      </>
    );
  }
  if (view.mine && !view.archived)
    return (
      <>
        <a href={base} className="text-[#ffd27a] underline">
          Back to the mountain
        </a>
        <MyWarriorsEntry
          event={event}
          bracket={bracket}
          chainNow={chainNow}
          onChanged={onChanged}
          onSelect={(id) => window.location.assign(base + "&warrior=" + id)}
          onWatch={({ round, matchIndex }) =>
            window.location.assign(fightLink(base, round, matchIndex))
          }
        />
        <a
          className={cn(pixel.button, "mt-6 inline-block")}
          href={base + "&results=1"}
        >
          All results
        </a>
      </>
    );
  if (
    event.status === "finished" &&
    bracket?.champion &&
    !view.results &&
    !selected
  ) {
    const final = bracket.rounds.at(-1);
    const match = final?.matches.find((m) => m.kind === "fought");
    if (final && match)
      return (
        <div className="text-center">
          <Headline
            title="The summit awaits"
            detail="The final is over. Watch the fight to see who took the crown."
          />
          <div className="mt-6 flex flex-wrap justify-center gap-4">
            <a
              className={pixel.buttonOn}
              href={fightLink(base, final.round, match.index)}
            >
              Watch the final
            </a>
            {!view.archived && (
              <a className={pixel.button} href={base + "&mine=1"}>
                Watch my fights
              </a>
            )}
            <a className={pixel.button} href={base + "&results=1"}>
              {view.archived ? "Show the Chronicle" : "Show results and claims"}
            </a>
          </div>
        </div>
      );
  }
  const name = roundName(event.totalRounds, event.round, event.byes);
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

  const opening = event.byes > 0 && latest?.round === 1;
  const lonePlayIn = event.bracketSize / 2 - event.byes === 1;
  const replay = latestFought.at(-1);
  const headline = (() => {
    switch (event.status) {
      case "signup":
      case "seeding": {
        const message = gateMessage(
          { ...event, count: event.entrants.length },
          chainNow,
        );
        return event.signupEnd > chainNow
          ? {
              ...message,
              detail:
                message.detail +
                " " +
                clock(event.signupEnd - chainNow) +
                " left.",
            }
          : message;
      }
      case "running":
        return {
          title: name,
          detail: event.randomnessReady
            ? `Round ${event.round} of ${event.totalRounds} · ${settled} of ${fought} ${fought === 1 ? "fight" : "fights"} settled.`
            : event.nextRoundAt > chainNow
              ? `Round ${event.round} of ${event.totalRounds} starts in ${clock(event.nextRoundAt - chainNow)}.`
              : `Round ${event.round} of ${event.totalRounds} · Waiting for the oracle’s call.`,
          live: true,
        };
      case "finished":
        return {
          title: "We have a champion",
          detail: `${event.fallen} burned · ${event.imprisoned} imprisoned · One crown`,
        };
      case "aborted":
        return {
          title: "The climb has stopped",
          detail:
            "You can claim your Warriors still on the mountain. Burns and transfers to the Prison are final.",
        };
    }
  })();

  return (
    <>
      <Headline {...headline} />
      {selected && !selectedPath && (
        <p role="status" className="mt-4 text-center">
          No climb found for Warrior #{selected} in this draw.
        </p>
      )}
      {event.status === "running" &&
        (event.round === 1 || (event.round === 2 && event.byes > 0)) && (
          <p className="mx-auto mt-3 max-w-xl text-center text-[#ffd27a]">
            <strong>Opening Bloodbath</strong> ·{" "}
            {event.round === 1 && event.byes > 0
              ? `${event.byes} ${event.byes === 1 ? "Warrior has a bye" : "Warriors have byes"}. All ${fought + event.byes} survivors fight in the first full round, which can start ${PLAY_IN_BREAK_MINUTES} minutes after the last play-in settles.`
              : event.byes > 0
                ? `${lonePlayIn ? "The play-in is over." : "The play-ins are over."} Everyone still standing fights in this round.`
                : "Full bracket. Every Warrior fights in this round."}
          </p>
        )}
      <div
        className={cn(
          event.status === "running" &&
            "mx-auto grid max-w-5xl items-center gap-x-8 lg:grid-cols-2",
        )}
      >
        {event.status === "running" && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {latest && replay && (
              <a
                className={pixel.buttonOn}
                href={
                  opening && lonePlayIn
                    ? fightLink(base, 1, replay.index)
                    : "#fight-night"
                }
              >
                {opening
                  ? lonePlayIn
                    ? "Watch the play-in"
                    : "Watch the play-ins"
                  : "Watch Fight Night"}
              </a>
            )}
            {currentRound?.matches.some((m) => m.kind === "pending") && (
              <a className={pixel.button} href="#up-next">
                Up next
              </a>
            )}
            <a className={pixel.button} href="#my-warriors">
              My Warriors
            </a>
          </div>
        )}
        {event.entrants.length > 0 && (
          <FindWarrior entrants={event.entrants} onSelect={setSelected} />
        )}
      </div>
      {event.status === "finished" && !view.archived && (
        <p className="mt-4 text-center">
          <a className="underline text-[#ffd27a]" href="#my-warriors">
            Jump to My Warriors and claims
          </a>
        </p>
      )}

      {event.seasonId > 1 && (
        <p className="mt-4 text-center text-sm">
          <a
            className="underline text-[#ffd27a]"
            href={`?season=${event.seasonId - 1}`}
          >
            Earlier claims
          </a>
        </p>
      )}
      {event.status === "finished" && bracket?.champion ? (
        <Chronicle
          champion={bracket.champion}
          entrants={event.entrants}
          onSelect={setSelected}
        />
      ) : null}
      {favorites.ids.length > 0 && (
        <section
          aria-label="Following"
          className="mt-6 flex flex-wrap items-center justify-center gap-2"
        >
          <span className={pixel.pixelText}>Following</span>
          {event.entrants
            .filter((w) => favorites.ids.includes(w.tokenId))
            .map((w) => (
              <button
                className={pixel.button}
                key={w.tokenId}
                onClick={() => setSelected(w.tokenId)}
              >
                {w.name} #{w.tokenId}
              </button>
            ))}
        </section>
      )}
      <Stats event={event} />
      {view.archived ? (
        <p className="mt-5 text-center text-[#ffd27a]">
          Archived results ·{" "}
          <a
            className="underline"
            href={seasonLink(event.seasonId) + "&results=1"}
          >
            Check live claims
          </a>
        </p>
      ) : (
        <MyWarriorsEntry
          event={event}
          bracket={bracket}
          chainNow={chainNow}
          onWatch={watch}
          onSelect={setSelected}
          onChanged={onChanged}
        />
      )}
      {event.status === "signup" ? <RecentEntrants event={event} /> : null}
      {bracket ? (
        <>
          <FightNight
            context={context}
            rounds={bracket.rounds}
            base={base}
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
          key={selectedPath.warrior.tokenId}
          base={base}
          favorites={favorites}
          path={selectedPath}
          registration={registration}
          aborted={event.status === "aborted"}
          championId={bracket?.champion?.tokenId}
          totalRounds={event.totalRounds}
          onClose={close}
          onSelect={setSelected}
        />
      ) : null}
    </>
  );
};

export const LiveView = ({
  view,
  season,
  fates,
  fight,
  memorial,
}: {
  view: View;
  season?: number;
  fates: FateLines;
  fight: FightLines;
  memorial: MemorialLines;
}) => {
  const { snapshot, failed, chainNow, refresh } = useLiveSnapshot(
    season,
    view.archived,
  );
  if (view.archived && failed && season)
    return (
      <p role="alert" className="text-center">
        Archive unavailable.{" "}
        <a className="underline" href={seasonLink(season) + "&results=1"}>
          Open live results and claims
        </a>
      </p>
    );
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
      {season && !view.archived && !view.mine && (
        <p className="mb-4 text-center">
          <a href="/magic/muscle-mountain/live?archive=0" className="underline">
            Back to the mountain
          </a>
        </p>
      )}
      {failed ? (
        <p className="mb-6 text-center text-sm text-[#ff5a3c]">
          Lost contact with the mountain. Showing the last update.
        </p>
      ) : null}
      {/* An archive's claims are frozen, so ask the chain there instead. */}
      {view.archived ? (
        <ClaimReminder />
      ) : snapshot.status !== "unscheduled" && !view.mine ? (
        <LiveClaimReminder event={snapshot} />
      ) : null}
      {snapshot.status === "unscheduled" ? (
        <Headline
          title="The gate is still shut"
          detail="The mountain hasn't opened its gym yet. Check back soon."
        />
      ) : (
        <EventView
          key={`${snapshot.contract.mountain}:${snapshot.seasonId}`}
          view={view}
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
