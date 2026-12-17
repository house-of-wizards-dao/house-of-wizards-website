"use client";

import { useMemo, useState } from "react";
import { Crown, Flag, Flame, Lock } from "lucide-react";
import {
  BPS,
  buildBracket,
  roundName,
  roundOdds,
  type BracketMatch,
  type BracketRound,
  type MountainOdds,
  type RoundOdds,
} from "@/lib/muscle-mountain/bracket";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { cn } from "@/lib/utils";
import { metalChrome } from "./styles";

type SimulatedSeason = { seedWord: bigint; roundWords: readonly bigint[] };

// Fixed first climb so the server render and hydration agree.
const FIRST_SEASON: SimulatedSeason = {
  seedWord: 0x6d6f756e7461696en,
  roundWords: [11n, 22n, 33n, 44n, 55n, 66n, 77n, 88n, 99n, 110n],
};

const randomWord = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return BigInt(
    `0x${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`,
  );
};

const randomSeason = (): SimulatedSeason => ({
  seedWord: randomWord(),
  roundWords: Array.from({ length: 10 }, randomWord),
});

const percent = (bps: number) => `${(bps / BPS) * 100}%`;

type Fate = "climbing" | "fallen" | "jailed" | "out" | "waiting";

const fateLabel: Record<Fate, string> = {
  climbing: "climbs on",
  fallen: "fell",
  jailed: "sent to the Forgotten Prison",
  out: "walked away",
  waiting: "waiting to fight",
};

const OddsLabel = ({ deathBps, prisonBps }: RoundOdds) => (
  <>
    <span className="ml-2 text-[#ff5a3c]">{percent(deathBps)} death</span>
    <span className="ml-2 text-[#b9a7c9]">{percent(prisonBps)} prison</span>
  </>
);

const Portrait = ({
  warrior,
  fate,
  size = "size-11",
}: {
  warrior: MountainWarrior;
  fate: Fate;
  size?: string;
}) => (
  <span className="relative inline-flex shrink-0" title={warrior.name}>
    {/* Warrior portraits come from the Forgotten Runes image API. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img
      src={warrior.imageUrl}
      alt=""
      loading="lazy"
      className={cn(
        size,
        "bg-[#1c1014] [image-rendering:pixelated]",
        fate === "climbing" && "ring-2 ring-[#f2efe8]",
        fate === "waiting" && "ring-1 ring-[#f2efe8]/20",
        fate === "out" && "opacity-35 grayscale",
        fate === "fallen" && "opacity-40 grayscale",
        fate === "jailed" && "opacity-40 grayscale",
      )}
    />
    {fate === "jailed" ? (
      <Lock
        aria-hidden
        className="absolute -bottom-1 -right-1 size-4 fill-[#2a161b] text-[#b9a7c9]"
      />
    ) : null}
    {fate === "fallen" ? (
      <Flame
        aria-hidden
        className="absolute -bottom-1 -right-1 size-4 fill-[#e2482b] text-[#ff5a3c]"
      />
    ) : null}
    <span className="sr-only">
      {warrior.name}, {fateLabel[fate]}
    </span>
  </span>
);

const fateOf = (
  match: Extract<BracketMatch<MountainWarrior>, { kind: "fought" }>,
  warrior: MountainWarrior,
): Fate =>
  warrior === match.winner
    ? "climbing"
    : match.fate === "fell"
      ? "fallen"
      : match.fate === "imprisoned"
        ? "jailed"
        : "out";

const MatchTile = ({ match }: { match: BracketMatch<MountainWarrior> }) => (
  <li className="flex items-center gap-2 bg-[#120a0d]/80 p-1.5 ring-1 ring-[#f2efe8]/10">
    {match.kind === "bye" ? (
      <>
        <Portrait warrior={match.warrior} fate="climbing" />
        <span className="text-[10px] font-semibold uppercase text-[#f2efe8]/45">
          Bye
        </span>
      </>
    ) : (
      <>
        <Portrait
          warrior={match.first}
          fate={
            match.kind === "fought" ? fateOf(match, match.first) : "waiting"
          }
        />
        <span
          aria-hidden
          className="text-[10px] font-extrabold uppercase text-[#ff5a3c]/80"
        >
          vs
        </span>
        <Portrait
          warrior={match.second}
          fate={
            match.kind === "fought" ? fateOf(match, match.second) : "waiting"
          }
        />
      </>
    )}
  </li>
);

const UnclimbedLedge = ({
  name,
  odds,
  slots,
}: {
  name: string;
  odds: RoundOdds;
  slots: number;
}) => (
  <section aria-label={name} className="flex flex-col items-center gap-2">
    <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2efe8]/40">
      {name}
      <span className="opacity-70">
        <OddsLabel {...odds} />
      </span>
    </h3>
    <ol className="flex justify-center gap-3">
      {Array.from({ length: slots }, (_, index) => (
        <li
          key={index}
          aria-hidden
          className="flex items-center gap-2 border border-dashed border-[#f2efe8]/15 p-1.5"
        >
          <span className="size-11 bg-[#f2efe8]/5" />
          <span className="size-11 bg-[#f2efe8]/5" />
        </li>
      ))}
    </ol>
  </section>
);

const Summit = ({ champion }: { champion: MountainWarrior | null }) => (
  <section aria-label="Summit" className="flex flex-col items-center pb-2">
    {champion ? (
      <>
        <Crown aria-hidden className="mb-2 size-7 text-[#ffd27a]" />
        <Portrait warrior={champion} fate="climbing" size="size-20" />
        <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#ffd27a]">
          Champion of Muscle Mountain
        </p>
        <p className={`${metalChrome} text-3xl tracking-wide`}>
          {champion.name}
        </p>
      </>
    ) : (
      <>
        <Flag aria-hidden className="size-7 text-[#f2efe8]/60" />
        <p className="mt-2 text-xs uppercase tracking-[0.2em] text-[#f2efe8]/50">
          The summit awaits
        </p>
      </>
    )}
  </section>
);

const FightFeed = ({ round }: { round: BracketRound<MountainWarrior> }) => (
  <section aria-label={`${round.name} results`} className="mt-10">
    <h3 className={`${metalChrome} text-2xl tracking-wide`}>
      {round.name} results
    </h3>
    <ul className="mt-3 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
      {round.matches.map((match) =>
        match.kind === "fought" ? (
          <li key={match.index} className="leading-6 text-[#f2efe8]/75">
            <span className="font-semibold text-[#f2efe8]">
              {match.winner.name}
            </span>{" "}
            beat {match.loser.name}.{" "}
            {match.fate === "fell" ? (
              <span className="font-semibold text-[#ff5a3c]">
                {match.loser.name} fell.
              </span>
            ) : match.fate === "imprisoned" ? (
              <span className="font-semibold text-[#b9a7c9]">
                {match.loser.name} was dragged to the Forgotten Prison.
              </span>
            ) : (
              <span className="text-[#f2efe8]/55">
                {match.loser.name} walked away.
              </span>
            )}
          </li>
        ) : match.kind === "bye" ? (
          <li key={match.index} className="leading-6 text-[#f2efe8]/55">
            {match.warrior.name} climbed on a bye.
          </li>
        ) : null,
      )}
    </ul>
  </section>
);

export const BracketPreview = ({
  warriors,
  odds,
}: {
  warriors: readonly MountainWarrior[];
  odds: MountainOdds;
}) => {
  const [season, setSeason] = useState<SimulatedSeason>(FIRST_SEASON);
  const [revealed, setRevealed] = useState(0);
  const bracket = useMemo(
    () =>
      buildBracket({
        entrants: warriors,
        odds,
        seedWord: season.seedWord,
        roundWords: season.roundWords.slice(0, revealed),
      }),
    [warriors, odds, season, revealed],
  );
  const next = bracket.rounds.at(-1);
  const pending =
    next?.matches.some((match) => match.kind === "pending") ?? false;
  const lastFought = revealed > 0 ? bracket.rounds.at(pending ? -2 : -1) : null;
  const lastFates = (fate: "fell" | "imprisoned") =>
    lastFought?.matches.filter(
      (match) => match.kind === "fought" && match.fate === fate,
    ).length ?? 0;
  const lastFallen = lastFates("fell");
  const lastJailed = lastFates("imprisoned");

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-center gap-3">
        {pending && next ? (
          <button
            type="button"
            onClick={() => setRevealed((count) => count + 1)}
            className="bg-[#ff5a3c] px-5 py-2.5 text-sm font-extrabold uppercase tracking-wide text-[#120a0d] hover:bg-[#ff7a5c]"
          >
            Fight the {next.name}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => {
            setSeason(randomSeason());
            setRevealed(0);
          }}
          className="px-5 py-2.5 text-sm font-semibold uppercase tracking-wide text-[#f2efe8] ring-1 ring-[#f2efe8]/30 hover:bg-[#f2efe8]/10"
        >
          New preview climb
        </button>
        {pending && next ? (
          <p className="text-xs text-[#f2efe8]/55">
            Losers in the {next.name}: {percent(next.deathBps)} die,{" "}
            {percent(next.prisonBps)} go to the Forgotten Prison, the rest walk
            away.
          </p>
        ) : null}
      </div>

      <p role="status" className="mt-4 min-h-6 text-sm text-[#f2efe8]/85">
        {bracket.champion
          ? `${bracket.champion.name} is crowned Champion of Muscle Mountain. ${bracket.fallen.length} fell and ${bracket.imprisoned.length} were imprisoned on the way up.`
          : lastFought
            ? `${lastFought.name} decided. ${lastFallen + lastJailed === 0 ? "Every loser walked away." : `${lastFallen} fell, ${lastJailed} imprisoned.`}`
            : "The bracket is drawn. No fights yet."}
      </p>

      <div className="mt-6 overflow-x-auto pb-4">
        <div className="relative isolate mx-auto min-w-[64rem] pt-4">
          <div
            aria-hidden
            className="absolute inset-x-0 bottom-0 top-10 -z-10 bg-[linear-gradient(180deg,#3a1e24,#1c1014)] [clip-path:polygon(50%_0,100%_100%,0_100%)]"
          />
          <ol className="flex flex-col-reverse gap-7">
            {bracket.rounds.map((round) => (
              <li key={round.round}>
                <section
                  aria-label={round.name}
                  className="flex flex-col items-center gap-2"
                >
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2efe8]/70">
                    {round.name}
                    <OddsLabel {...round} />
                  </h3>
                  <ol className="flex justify-center gap-3">
                    {round.matches.map((match) => (
                      <MatchTile key={match.index} match={match} />
                    ))}
                  </ol>
                </section>
              </li>
            ))}
            {Array.from(
              { length: bracket.shape.rounds - bracket.rounds.length },
              (_, index) => bracket.rounds.length + 1 + index,
            ).map((round) => (
              <li key={round}>
                <UnclimbedLedge
                  name={roundName(bracket.shape.rounds, round)}
                  odds={roundOdds(odds, bracket.shape.rounds, round)}
                  slots={bracket.shape.size >> round}
                />
              </li>
            ))}
            <li>
              <Summit champion={bracket.champion} />
            </li>
          </ol>
        </div>
      </div>

      {lastFought ? <FightFeed round={lastFought} /> : null}
    </div>
  );
};
