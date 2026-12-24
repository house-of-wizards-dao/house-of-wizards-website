"use client";

import { useMemo, useState } from "react";
import type { SeasonBracket } from "@/lib/muscle-mountain/bracket";
import type { LiveEvent } from "@/lib/muscle-mountain/live-types";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { cn } from "@/lib/utils";
import { OddsLabel, Portrait } from "../bracket-parts";
import type { TapeLines } from "../lore";
import { pixel } from "../pixel";
import { metalChrome } from "../styles";
import { clock } from "./clock";
import {
  tapeFor,
  upNext,
  type Tape,
  type UpcomingFight,
} from "./tale-of-the-tape";

const PAGE = 12;

const STATS: readonly {
  label: string;
  value: (tape: Tape) => string;
}[] = [
  { label: "Bench press", value: (t) => `${t.benchPress} lbs` },
  { label: "Leg day attendance", value: (t) => `${t.legDay}%` },
  { label: "Flex aura", value: (t) => `${t.aura}/10` },
  { label: "Fuel", value: (t) => t.protein },
  { label: "Battle cry", value: (t) => `“${t.battleCry}”` },
];

const Corner = ({
  warrior,
  align,
  onSelect,
}: {
  warrior: MountainWarrior;
  align: "left" | "right";
  onSelect: (tokenId: string) => void;
}) => (
  <button
    type="button"
    onClick={() => onSelect(warrior.tokenId)}
    aria-label={`Open ${warrior.name}`}
    className={cn(
      "flex min-w-0 flex-col items-center gap-2 focus-visible:outline-2 focus-visible:outline-[#ff5a3c]",
      align === "left" ? "sm:items-end" : "sm:items-start",
    )}
  >
    {/* Warrior art faces left; turn the left corner to face its opponent. */}
    <span className={cn(align === "left" && "-scale-x-100")}>
      <Portrait warrior={warrior} fate="waiting" size="size-24 sm:size-28" />
    </span>
    <span
      className={cn(
        pixel.pixelText,
        "max-w-full truncate text-sm text-[#f2efe8]",
      )}
    >
      {warrior.name}
    </span>
    {warrior.signature && (
      <span className="text-xs text-[#ffd27a]">{warrior.signature.name}</span>
    )}
  </button>
);

// The full Tale of the Tape for one fight: both Warriors and their stats side
// by side, the stat names down the middle.
const TapeCard = ({
  fight,
  lines,
  main,
  onSelect,
}: {
  fight: UpcomingFight;
  lines: TapeLines;
  main: boolean;
  onSelect: (tokenId: string) => void;
}) => {
  const left = tapeFor(fight.first.tokenId, lines);
  const right = tapeFor(fight.second.tokenId, lines);
  return (
    <article
      aria-label={`Tale of the Tape: ${fight.first.name} versus ${fight.second.name}`}
      className={cn(
        main ? pixel.frameGold : pixel.frameHot,
        pixel.stone,
        "mt-5 p-5",
      )}
    >
      <p
        className={cn(
          pixel.pixelText,
          "text-center text-xs uppercase tracking-[0.25em] text-[#ffd27a]",
        )}
      >
        {main ? "Main event" : "Tale of the Tape"}
      </p>
      {fight.civilWar ? (
        <p className="mt-1 text-center text-xs text-[#b9a7c9]">
          {lines.civilWar}
        </p>
      ) : null}
      <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <Corner warrior={fight.first} align="left" onSelect={onSelect} />
        <span
          aria-hidden
          className={`${metalChrome} text-4xl tracking-wide sm:text-5xl`}
        >
          VS
        </span>
        <Corner warrior={fight.second} align="right" onSelect={onSelect} />
      </div>
      <dl className="mt-5 grid grid-cols-[1fr_auto_1fr] gap-x-3 gap-y-1.5 text-sm">
        {STATS.map((stat) => (
          <div key={stat.label} className="contents">
            <dd className="text-right text-[#f2efe8]">{stat.value(left)}</dd>
            <dt
              className={cn(
                pixel.pixelText,
                "self-center text-center text-[10px] uppercase text-[#f2efe8]/50",
              )}
            >
              {stat.label}
            </dt>
            <dd className="text-[#f2efe8]">{stat.value(right)}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
};

// What's coming between rounds: every fight still to settle, a headline
// "main event" with its Tale of the Tape, and when the round begins.
export const UpNext = ({
  event,
  bracket,
  chainNow,
  lines,
  onSelect,
}: {
  event: LiveEvent;
  bracket: SeasonBracket<MountainWarrior>;
  chainNow: number;
  lines: TapeLines;
  onSelect: (tokenId: string) => void;
}) => {
  const spotlight = Math.floor(chainNow / 3600);
  const next = useMemo(
    () => upNext(event, bracket, spotlight),
    [event, bracket, spotlight],
  );
  const [featured, setFeatured] = useState<number | null>(null);
  const [shown, setShown] = useState(PAGE);
  if (!next) return null;
  const card =
    next.fights.find((fight) => fight.index === featured) ?? next.mainEvent;
  const when =
    next.startsAt === null
      ? next.fights.length === 1
        ? "One fight left in this round."
        : `${next.fights.length.toLocaleString("en-US")} fights left in this round.`
      : next.startsAt > chainNow
        ? `Starts in ${clock(next.startsAt - chainNow)}.`
        : "Waiting for the oracle’s call.";
  return (
    <section aria-labelledby="up-next" className="mt-16">
      <h2 id="up-next" className={`${metalChrome} text-4xl tracking-wide`}>
        Up next: {next.name}
      </h2>
      <p className={cn(pixel.pixelText, "mt-2 text-sm text-[#ffd27a]")}>
        {when}
      </p>
      <p
        className={cn(
          pixel.pixelText,
          "mt-1 text-xs uppercase text-[#f2efe8]/65",
        )}
      >
        Loser’s odds
        <OddsLabel {...next.odds} />
      </p>
      <TapeCard
        key={card.index}
        fight={card}
        lines={lines}
        main={card === next.mainEvent}
        onSelect={onSelect}
      />
      <p className="mt-3 text-xs text-[#f2efe8]/45">{lines.disclaimer}</p>
      {next.fights.length > 1 ? (
        <>
          <h3
            className={cn(
              pixel.pixelText,
              "mt-8 text-sm uppercase text-[#f2efe8]/65",
            )}
          >
            The whole card
          </h3>
          <ol className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-3">
            {next.fights.slice(0, shown).map((fight) => (
              <li key={fight.index}>
                <button
                  type="button"
                  aria-pressed={fight === card}
                  aria-label={`${fight.first.name} versus ${fight.second.name}`}
                  onClick={() => setFeatured(fight.index)}
                  className={cn(
                    fight === card ? pixel.frameHot : pixel.frame,
                    pixel.stone,
                    "flex w-full items-center gap-2 p-2 text-left hover:[--rim:#ff8a5c]",
                  )}
                >
                  <Portrait
                    warrior={fight.first}
                    facingRight
                    fate="waiting"
                    size="size-14"
                  />
                  <span
                    aria-hidden
                    className="text-[10px] font-extrabold uppercase text-[#ff5a3c]/80"
                  >
                    vs
                  </span>
                  <Portrait
                    warrior={fight.second}
                    fate="waiting"
                    size="size-14"
                  />
                  <span
                    className={cn(
                      pixel.pixelText,
                      "ml-1 min-w-0 flex-1 text-[11px] uppercase text-[#f2efe8]/60",
                    )}
                  >
                    {fight === next.mainEvent
                      ? "Main event"
                      : fight.civilWar
                        ? "Same wallet"
                        : "See the tape"}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {next.fights.length > shown ? (
            <button
              type="button"
              onClick={() => setShown((n) => n + PAGE)}
              className={cn(pixel.button, "mt-4")}
            >
              Show more ({(next.fights.length - shown).toLocaleString("en-US")}{" "}
              left)
            </button>
          ) : null}
        </>
      ) : null}
    </section>
  );
};
