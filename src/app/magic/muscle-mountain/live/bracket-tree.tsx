"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  roundName,
  type BracketMatch,
  type SeasonBracket,
} from "@/lib/muscle-mountain/bracket";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { cn } from "@/lib/utils";
import { Portrait, fateOf, type Fate } from "../bracket-parts";
import { MountainAmbience, ambient } from "../ambient";
import { pixel } from "../pixel";
import { metalChrome } from "../styles";

// The bracket stands on the ledges of the mountain art: the champion on the
// summit, the rounds in view on the four ledges below it. A whole field can
// be thousands of matches wide, so the bottom ledge shows SECTION matches at
// a time.
const SECTION = 4;

// Where each ledge's walking surface sits in the art, in percent of the
// image: its top edge and its left and right ends.
type Shelf = { top: number; left: number; right: number };
const SUMMIT: Shelf = { top: 15.6, left: 40, right: 60 };
// Top ledge first.
const LEDGES: readonly Shelf[] = [
  { top: 29.9, left: 27, right: 73 },
  { top: 45.8, left: 20.5, right: 79.5 },
  { top: 62.2, left: 13.5, right: 86.5 },
  { top: 81.2, left: 5, right: 95 },
];
const BAND = LEDGES.length;

// Portrait sizes as a share of the art's width, so a Warrior standing on a
// ledge never reaches the name plate hanging under the ledge above. The
// tightest gap between ledges is about 8% of the width.
const LEDGE_SIZE = "size-[5cqw]";
// Eight fights abreast (the overview's preview) leave less room each.
const CROWDED_SIZE = "size-[4.3cqw]";
const SUMMIT_SIZE = "size-[5.5cqw]";

type Picking = {
  selected: string | null;
  // Without it, Warriors are shown but can't be opened.
  onSelect?: (tokenId: string) => void;
};

const onShelf = (shelf: Shelf) => ({
  left: `${shelf.left}%`,
  width: `${shelf.right - shelf.left}%`,
  bottom: `${100 - shelf.top}%`,
});

const Fighter = ({
  warrior,
  fate,
  size,
  facingRight = false,
  selected,
  onSelect,
}: Picking & {
  warrior: MountainWarrior;
  fate: Fate;
  size: string;
  facingRight?: boolean;
}) => {
  // Warriors waiting for their fight do reps, each on its own beat.
  const body = (
    <span
      className={cn("block", fate === "waiting" && ambient.idleRep)}
      style={
        fate === "waiting"
          ? { animationDelay: `${-(Number(warrior.tokenId) % 16) * 0.1}s` }
          : undefined
      }
    >
      <Portrait
        warrior={warrior}
        fate={fate}
        size={size}
        facingRight={facingRight}
      />
    </span>
  );
  return onSelect ? (
    <button
      type="button"
      onClick={() => onSelect(warrior.tokenId)}
      data-warrior={warrior.tokenId}
      aria-label={`Open ${warrior.name}`}
      title={warrior.name}
      className={cn(
        "p-0.5 hover:-translate-y-1",
        warrior.tokenId === selected && pixel.frameHot,
      )}
    >
      {body}
    </button>
  ) : (
    <span className="p-0.5" title={warrior.name}>
      {body}
    </span>
  );
};

const Waiting = ({ size, label = "?" }: { size: string; label?: string }) => (
  <span
    className={cn(
      pixel.pixelText,
      size,
      "flex items-center justify-center bg-[#120a0d]/70 text-[10px] uppercase text-[#f2efe8]/40",
    )}
  >
    {label}
  </span>
);

// One match, standing on a ledge.
const Bout = ({
  match,
  size,
  showVs,
  ...picking
}: Picking & {
  match: BracketMatch<MountainWarrior> | undefined;
  size: string;
  // A crowded ledge drops the "vs" to give the portraits room.
  showVs: boolean;
}) => (
  <li className="flex items-end gap-0.5 bg-[#0d0709]/70 px-1 pt-1 shadow-[0_4px_0_0_#0d0709]">
    {!match ? (
      <>
        <Waiting size={size} />
        {showVs ? <Vs /> : null}
        <Waiting size={size} />
      </>
    ) : match.kind === "bye" ? (
      <>
        <Fighter
          warrior={match.warrior}
          fate="climbing"
          size={size}
          {...picking}
        />
        {showVs ? <Vs /> : null}
        <Waiting size={size} label="bye" />
      </>
    ) : (
      <>
        <Fighter
          warrior={match.first}
          facingRight
          fate={
            match.kind === "fought" ? fateOf(match, match.first) : "waiting"
          }
          size={size}
          {...picking}
        />
        {showVs ? <Vs /> : null}
        <Fighter
          warrior={match.second}
          fate={
            match.kind === "fought" ? fateOf(match, match.second) : "waiting"
          }
          size={size}
          {...picking}
        />
      </>
    )}
  </li>
);

const Vs = () => (
  <span
    aria-hidden
    className={cn(
      pixel.pixelText,
      "self-center px-0.5 text-[10px] font-bold uppercase text-[#ff5a3c] [text-shadow:1px_1px_0_#000]",
    )}
  >
    vs
  </span>
);

// A round's name, on a plate fixed to the front of the ledge's left end.
const LedgeName = ({ shelf, name }: { shelf: Shelf; name: string }) => (
  <h3
    className={cn(
      pixel.pixelText,
      "absolute bg-[#0d0709]/80 px-2 py-0.5 text-[11px] font-bold uppercase text-[#ffd27a] [text-shadow:1px_1px_0_#000]",
    )}
    style={{ left: `${shelf.left + 1}%`, top: `${shelf.top + 1}%` }}
  >
    {name}
  </h3>
);

// The bracket standing on the ledges art: up to four rounds, starting from
// round `start` at the bottom, `width` matches wide from match `first`, with
// the summit above. Shared by the live page and the overview's preview.
export const MountainStage = ({
  bracket,
  start,
  first,
  width,
  ...picking
}: Picking & {
  bracket: SeasonBracket<MountainWarrior>;
  start: number;
  first: number;
  width: number;
}) => {
  const totalRounds = bracket.shape.rounds;
  const tiers = Array.from(
    { length: Math.min(BAND, totalRounds - start + 1) },
    (_, offset) => ({
      round: start + offset,
      from: first >> offset,
      count: Math.max(1, width >> offset),
    }),
  );
  const top = tiers[tiers.length - 1];
  const showsFinal = top.round === totalRounds;
  // The highest round in view stands on the top ledge, and so on down.
  const placed = [...tiers].reverse().map((tier, index) => ({
    ...tier,
    shelf: LEDGES[index],
  }));
  const champion = bracket.champion;

  return (
    <div data-ledges className="mt-6 overflow-x-auto">
      <div className="@container relative aspect-[1672/941] min-w-[64rem]">
        <Image
          src="/img/muscle-mountain/ledges.png"
          alt=""
          fill
          sizes="(min-width: 72rem) 72rem, 64rem"
          className="object-cover [image-rendering:pixelated]"
        />
        <MountainAmbience />

        {/* The summit: the champion, or who climbs on above this view. */}
        <div
          className="absolute flex flex-col items-center"
          style={onShelf(SUMMIT)}
        >
          {showsFinal ? (
            <>
              <p
                className={cn(
                  pixel.pixelText,
                  "mb-1.5 bg-[#0d0709]/80 px-2 py-0.5 text-center text-[11px] font-bold uppercase text-[#ffd27a] [text-shadow:1px_1px_0_#000]",
                )}
              >
                {/* Just the title: a name would run into the braziers. */}
                Champion
              </p>
              {champion ? (
                <button
                  type="button"
                  onClick={() => picking.onSelect?.(champion.tokenId)}
                  aria-label={`Open ${champion.name}, champion`}
                  className={cn(
                    champion.tokenId === picking.selected
                      ? pixel.frameHot
                      : pixel.frameGold,
                    "bg-[#2a0d14] p-0.5 hover:-translate-y-1",
                  )}
                >
                  <Portrait
                    warrior={champion}
                    fate="climbing"
                    size={SUMMIT_SIZE}
                  />
                </button>
              ) : (
                <span
                  className={cn(
                    pixel.frameGold,
                    pixel.pixelText,
                    "flex items-center justify-center bg-[#2a0d14] text-2xl text-[#ffd27a]/60",
                    SUMMIT_SIZE,
                  )}
                >
                  ?
                </span>
              )}
            </>
          ) : (
            <span
              className={cn(
                pixel.pixelText,
                "mb-2 bg-[#0d0709]/80 px-2 py-1 text-center text-[11px] font-bold uppercase text-[#ffd27a]",
              )}
            >
              On to the {roundName(totalRounds, top.round + 1)}
            </span>
          )}
        </div>

        {placed.map((tier) => {
          const known = bracket.rounds.find((r) => r.round === tier.round);
          const crowded = tier.count >= 8;
          const portrait = crowded ? CROWDED_SIZE : LEDGE_SIZE;
          return (
            <div key={tier.round}>
              <LedgeName
                shelf={tier.shelf}
                name={roundName(totalRounds, tier.round, bracket.shape.byes)}
              />
              <ol
                className="absolute flex items-end justify-around"
                style={onShelf(tier.shelf)}
              >
                {Array.from(
                  { length: tier.count },
                  (_, i) => tier.from + i,
                ).map((matchIndex) => (
                  <Bout
                    key={matchIndex}
                    match={known?.matches[matchIndex]}
                    size={portrait}
                    showVs={!crowded}
                    {...picking}
                  />
                ))}
              </ol>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const BracketTree = ({
  bracket,
  ...picking
}: Picking & {
  bracket: SeasonBracket<MountainWarrior>;
}) => {
  const { rounds: totalRounds, size } = bracket.shape;
  const matchesIn = (round: number) => size >> round;
  const active = bracket.rounds.at(-1)?.round ?? 1;
  const [manual, setStart] = useState<number | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const stage = useRef<HTMLElement>(null);
  const start = manual ?? Math.min(active, Math.max(1, totalRounds - BAND + 1));
  const [section, setSection] = useState(0);
  if (picking.selected !== focused) {
    setFocused(picking.selected);
    if (picking.selected) {
      for (const round of [...bracket.rounds].reverse()) {
        const match = round.matches.find((m) =>
          m.kind === "bye"
            ? m.warrior.tokenId === picking.selected
            : m.first.tokenId === picking.selected ||
              m.second.tokenId === picking.selected,
        );
        if (!match) continue;
        setStart(round.round);
        setSection(Math.floor(match.index / SECTION));
        break;
      }
    }
  }
  useEffect(() => {
    if (!focused) return;
    const node = stage.current?.querySelector<HTMLElement>(
      `[data-warrior="${focused}"]`,
    );
    const strip = stage.current?.querySelector<HTMLElement>("[data-ledges]");
    if (node && strip)
      strip.scrollLeft +=
        node.getBoundingClientRect().left -
        strip.getBoundingClientRect().left +
        (node.offsetWidth - strip.clientWidth) / 2;
  }, [focused]);
  const sections = Math.max(1, Math.ceil(matchesIn(start) / SECTION));
  const current = Math.min(section, sections - 1);
  const first = current * SECTION;
  const width = Math.min(SECTION, matchesIn(start) - first);

  return (
    <section ref={stage} aria-labelledby="full-bracket" className="mt-16">
      <h2 id="full-bracket" className={`${metalChrome} text-4xl tracking-wide`}>
        The full bracket
      </h2>
      <div
        className={cn(
          pixel.pixelText,
          "mt-4 flex flex-wrap items-center gap-3 text-sm",
        )}
      >
        <span className="uppercase text-[#f2efe8]/60">Bottom ledge</span>
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => {
              setStart(null);
              setSection(0);
            }}
            className={manual === null ? pixel.buttonOn : pixel.button}
          >
            Follow round
          </button>
          {Array.from({ length: totalRounds }, (_, index) => index + 1).map(
            (round) => (
              <button
                key={round}
                type="button"
                aria-pressed={round === start}
                onClick={() => {
                  setStart(round);
                  setSection(0);
                }}
                className={round === start ? pixel.buttonOn : pixel.button}
              >
                {roundName(totalRounds, round, bracket.shape.byes)}
              </button>
            ),
          )}
        </div>
        {sections > 1 ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous section"
              disabled={current === 0}
              onClick={() => setSection(current - 1)}
              className={pixel.button}
            >
              ◀
            </button>
            <span className="tabular-nums text-[#f2efe8]/70">
              Section {current + 1} of {sections.toLocaleString("en-US")}
            </span>
            <button
              type="button"
              aria-label="Next section"
              disabled={current === sections - 1}
              onClick={() => setSection(current + 1)}
              className={pixel.button}
            >
              ▶
            </button>
          </div>
        ) : null}
      </div>

      <MountainStage
        bracket={bracket}
        start={start}
        first={first}
        width={width}
        {...picking}
      />
      <p className={cn(pixel.pixelText, "mt-3 text-xs text-[#f2efe8]/50")}>
        Winners climb a ledge. Click any Warrior to see its whole climb.
      </p>
    </section>
  );
};
