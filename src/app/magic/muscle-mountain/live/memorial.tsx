"use client";

import Link from "next/link";
import { tributeFor } from "@/lib/muscle-mountain/warriors";
import { roundName } from "@/lib/muscle-mountain/bracket";
import type { LiveEntrant, LiveEvent } from "@/lib/muscle-mountain/live-types";
import { cn } from "@/lib/utils";
import { Portrait, type Fate } from "../bracket-parts";
import type { MemorialLines } from "../lore";
import { PixelBars, PixelFlame, pixel } from "../pixel";
import { metalChrome } from "../styles";

// Latest losses first.
const byRoundOut = (a: LiveEntrant, b: LiveEntrant) => b.roundOut - a.roundOut;

const Roll = ({
  warriors,
  fate,
  totalRounds,
  byes,
  onSelect,
}: {
  warriors: readonly LiveEntrant[];
  fate: Extract<Fate, "fallen" | "jailed">;
  totalRounds: number;
  byes: number;
  onSelect: (tokenId: string) => void;
}) => (
  <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-2">
    {warriors.map((w) => (
      <li key={w.tokenId}>
        <button
          type="button"
          onClick={() => onSelect(w.tokenId)}
          className="flex w-full items-center gap-2 p-1 text-left hover:bg-[#ff5a3c]/10"
        >
          <Portrait warrior={w} fate={fate} size="size-14" />
          <span className="min-w-0">
            <span
              className={cn(
                pixel.pixelText,
                "block truncate text-sm text-[#f2efe8]",
              )}
            >
              {w.name}
            </span>
            <span className="block text-[11px] text-[#f2efe8]/45">
              {w.roundOut > 0 ? roundName(totalRounds, w.roundOut, byes) : ""}
            </span>
            {fate === "fallen" && (
              <span className="block text-xs text-[#ffd27a]">
                {tributeFor(w)}
              </span>
            )}
          </span>
        </button>
      </li>
    ))}
  </ul>
);

// Where the losers who didn't walk away ended up: burned Warriors on a
// memorial ledge, imprisoned ones in a cell that leads to their auction.
export const Memorial = ({
  event,
  lines,
  onSelect,
}: {
  event: LiveEvent;
  lines: MemorialLines;
  onSelect: (tokenId: string) => void;
}) => {
  const fallen = event.entrants
    .filter((e) => e.status === "fallen")
    .sort(byRoundOut);
  const jailed = event.entrants
    .filter((e) => e.status === "imprisoned")
    .sort(byRoundOut);
  if (fallen.length === 0 && jailed.length === 0) return null;
  return (
    <div className="mt-16 grid gap-6 lg:grid-cols-2">
      {fallen.length > 0 ? (
        <section
          aria-labelledby="memorial"
          className={cn(pixel.frame, pixel.stone, "relative p-5")}
        >
          <div aria-hidden className="absolute right-5 top-4 flex gap-1">
            <PixelFlame className="h-8 w-6" />
            <PixelFlame className="h-8 w-6" />
          </div>
          <h2
            id="memorial"
            className={`${metalChrome} pr-16 text-3xl tracking-wide`}
          >
            {lines.fallenTitle}
          </h2>
          <p className="mt-2 text-sm text-[#f2efe8]/60">{lines.fallenIntro}</p>
          <Roll
            warriors={fallen}
            fate="fallen"
            totalRounds={event.totalRounds}
            byes={event.byes}
            onSelect={onSelect}
          />
        </section>
      ) : null}
      {jailed.length > 0 ? (
        <section
          aria-labelledby="prison-cell"
          className={cn(pixel.frame, "relative bg-[#1a1220] p-5")}
        >
          <PixelBars className="pointer-events-none absolute inset-y-0 right-0 w-24 opacity-25" />
          <h2
            id="prison-cell"
            className={`${metalChrome} pr-16 text-3xl tracking-wide`}
          >
            {lines.prisonTitle}
          </h2>
          <p className="mt-2 text-sm text-[#f2efe8]/60">{lines.prisonIntro}</p>
          <Roll
            warriors={jailed}
            fate="jailed"
            totalRounds={event.totalRounds}
            byes={event.byes}
            onSelect={onSelect}
          />
          <Link
            href="/magic/forgotten-prison"
            className={cn(pixel.button, "relative mt-4 inline-block")}
          >
            {lines.prisonLink}
          </Link>
        </section>
      ) : null}
    </div>
  );
};
