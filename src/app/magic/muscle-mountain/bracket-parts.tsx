"use client";

import { Crown, Flag } from "lucide-react";
import {
  BPS,
  type BracketMatch,
  type BracketRound,
  type RoundOdds,
} from "@/lib/muscle-mountain/bracket";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { cn } from "@/lib/utils";
import { fateLine, type FateLines } from "./lore";
import { PixelBurned, PixelLock, pixel } from "./pixel";
import { metalChrome } from "./styles";

export const percent = (bps: number) => `${bps / (BPS / 100)}%`;

export type Fate = "climbing" | "fallen" | "jailed" | "out" | "waiting";

export const fateLabel: Record<Fate, string> = {
  climbing: "climbs on",
  fallen: "fell",
  jailed: "sent to the Forgotten Prison",
  out: "walked away",
  waiting: "waiting to fight",
};

export const OddsLabel = ({ deathBps, prisonBps }: RoundOdds) => (
  <>
    <span className="ml-2 text-[#ff5a3c]">{percent(deathBps)} burn</span>
    <span className="ml-2 text-[#b9a7c9]">{percent(prisonBps)} Prison</span>
  </>
);

export const Portrait = ({
  warrior,
  fate,
  size = "size-11",
  facingRight = false,
  caged = false,
}: {
  warrior: MountainWarrior;
  fate: Fate;
  size?: string;
  // Warrior art faces left; the left corner of a match is mirrored so the
  // two face each other.
  facingRight?: boolean;
  // Prison bars are drawn on top, padlock included, so the portrait skips its
  // own lock and stays bright enough to see between them.
  caged?: boolean;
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
        facingRight && "-scale-x-100",
        fate === "climbing" && "ring-2 ring-[#f2efe8]",
        fate === "waiting" && "ring-1 ring-[#f2efe8]/20",
        fate === "out" && "opacity-35 grayscale",
        fate === "fallen" && "opacity-40 grayscale",
        fate === "jailed" &&
          (caged ? "opacity-75 grayscale-[.6]" : "opacity-40 grayscale"),
      )}
    />
    {fate === "jailed" && !caged ? (
      <PixelLock className="absolute -bottom-1 -right-1 h-4 w-[14px]" />
    ) : null}
    {fate === "fallen" ? (
      <PixelBurned className="absolute -bottom-1 -right-1 h-[15px] w-5" />
    ) : null}
    <span className="sr-only">
      {warrior.name}, {fateLabel[fate]}
    </span>
  </span>
);

export const fateOf = (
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

// Wraps a portrait in a button when the page lets visitors open a Warrior.
const Pick = ({
  warrior,
  onSelect,
  children,
}: {
  warrior: MountainWarrior;
  onSelect?: (tokenId: string) => void;
  children: React.ReactNode;
}) =>
  onSelect ? (
    <button
      type="button"
      onClick={() => onSelect(warrior.tokenId)}
      aria-label={`Open ${warrior.name}`}
      className="focus-visible:outline-2 focus-visible:outline-[#ff5a3c]"
    >
      {children}
    </button>
  ) : (
    children
  );

export const MatchTile = ({
  match,
  size = "size-16",
  onSelect,
}: {
  match: BracketMatch<MountainWarrior>;
  size?: string;
  onSelect?: (tokenId: string) => void;
}) => (
  <li
    className={cn(
      pixel.frame,
      pixel.stone,
      "flex items-center justify-center gap-2 p-1.5",
    )}
  >
    {match.kind === "bye" ? (
      <>
        <Pick warrior={match.warrior} onSelect={onSelect}>
          <Portrait warrior={match.warrior} fate="climbing" size={size} />
        </Pick>
        <span className="text-[10px] font-semibold uppercase text-[#f2efe8]/45">
          Bye
        </span>
      </>
    ) : (
      <>
        <Pick warrior={match.first} onSelect={onSelect}>
          <Portrait
            size={size}
            facingRight
            warrior={match.first}
            fate={
              match.kind === "fought" ? fateOf(match, match.first) : "waiting"
            }
          />
        </Pick>
        <span
          aria-hidden
          className="text-[10px] font-extrabold uppercase text-[#ff5a3c]/80"
        >
          vs
        </span>
        <Pick warrior={match.second} onSelect={onSelect}>
          <Portrait
            size={size}
            warrior={match.second}
            fate={
              match.kind === "fought" ? fateOf(match, match.second) : "waiting"
            }
          />
        </Pick>
      </>
    )}
  </li>
);

export const Summit = ({ champion }: { champion: MountainWarrior | null }) => (
  <section aria-label="Summit" className="flex flex-col items-center pb-2">
    {champion ? (
      <>
        <Crown aria-hidden className="mb-3 size-9 text-[#ffd27a]" />
        <Portrait
          warrior={champion}
          fate="climbing"
          size="size-48 sm:size-60 lg:size-64"
        />
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.25em] text-[#ffd27a]">
          King of Muscle Mountain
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

export const FightFeed = ({
  round,
  fates,
}: {
  round: BracketRound<MountainWarrior>;
  fates: FateLines;
}) => (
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
                {fateLine(fates.fell, match.loser.name)}
              </span>
            ) : match.fate === "imprisoned" ? (
              <span className="font-semibold text-[#b9a7c9]">
                {fateLine(fates.jailed, match.loser.name)}
              </span>
            ) : (
              <span className="text-[#f2efe8]/55">
                {fateLine(fates.freed, match.loser.name)}
              </span>
            )}
          </li>
        ) : match.kind === "bye" ? (
          <li key={match.index} className="leading-6 text-[#f2efe8]/55">
            {fateLine(fates.bye, match.warrior.name)}
          </li>
        ) : null,
      )}
    </ul>
  </section>
);
