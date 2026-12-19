"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  BPS,
  expectedFates,
  openingDraw,
  type LoserFate,
  type MountainOdds,
  type RoundOdds,
} from "@/lib/muscle-mountain/bracket";
import { pixel, PixelCrown } from "./pixel";

// Highest ledge first, matching how the mountain is drawn. Each ledge is a
// little wider than the one above, so the list reads as a peak.
const LEDGES = [
  { name: "Final", tier: 0, width: "lg:w-[52%]" },
  { name: "Semifinals", tier: 1, width: "lg:w-[64%]" },
  { name: "Quarterfinals", tier: 2, width: "lg:w-[76%]" },
  { name: "Round of 16", tier: 3, width: "lg:w-[88%]" },
  { name: "Earlier rounds", tier: 4, width: "lg:w-full" },
] as const;

type Ledge = (typeof LEDGES)[number];

const FATES: Record<LoserFate, { cell: string; text: string; label: string }> =
  {
    fell: { cell: "bg-[#ff5a3c]", text: "text-[#ff5a3c]", label: "Burned" },
    imprisoned: {
      cell: "bg-[#7d6a8c]",
      text: "text-[#b9a7c9]",
      label: "Imprisoned",
    },
    freed: {
      cell: "bg-[#5e4c55]",
      text: "text-[#f2efe8]",
      label: "Walks away",
    },
  };

// Field sizes the "Lost to the mountain" slider steps through.
const FIELDS = [32, 33, 48, 64, 100, 250, 500, 1000, 2500, 5000] as const;

const percent = (bps: number) => `${(bps / BPS) * 100}%`;
const count = (value: number) => Math.round(value).toLocaleString("en-US");

const oddsFor = (odds: MountainOdds, ledge: Ledge): RoundOdds => ({
  deathBps: odds.death[ledge.tier],
  prisonBps: odds.prison[ledge.tier],
});

// One ledge of the mountain: its name, the three ways a loser leaves it as
// a stacked bar, and the odds.
const LedgeRow = ({ ledge, odds }: { ledge: Ledge; odds: RoundOdds }) => {
  const walkBps = BPS - odds.deathBps - odds.prisonBps;
  return (
    <li
      className={cn(
        "mx-auto w-full px-4 py-3",
        ledge.tier === 0 ? pixel.frameHot : pixel.frame,
        pixel.stone,
        ledge.width,
      )}
    >
      <span className="flex items-baseline justify-between gap-3">
        <span
          className={cn(
            pixel.pixelText,
            "text-sm font-bold uppercase tracking-wide",
            ledge.tier === 0 ? "text-[#ffd27a]" : "text-[#f2efe8]/85",
          )}
        >
          {ledge.name}
        </span>
        <span className="text-xs font-bold tabular-nums">
          <span className="text-[#ff5a3c]">{percent(odds.deathBps)}</span>
          <span className="sr-only"> of losers burn, </span>
          <span aria-hidden className="text-[#f2efe8]/30">
            {" · "}
          </span>
          <span className="text-[#b9a7c9]">{percent(odds.prisonBps)}</span>
          <span className="sr-only"> go to the Forgotten Prison, </span>
          <span aria-hidden className="text-[#f2efe8]/30">
            {" · "}
          </span>
          <span className="text-[#f2efe8]/60">{percent(walkBps)}</span>
          <span className="sr-only"> walk away</span>
        </span>
      </span>
      <span aria-hidden className="mt-2 flex h-2.5 bg-[#0b0507]">
        <span
          className={FATES.fell.cell}
          style={{ width: percent(odds.deathBps) }}
        />
        <span
          className={FATES.imprisoned.cell}
          style={{ width: percent(odds.prisonBps) }}
        />
        <span
          className={FATES.freed.cell}
          style={{ width: percent(walkBps) }}
        />
      </span>
    </li>
  );
};

// How a whole event shakes out for a field size picked on a slider.
const Losses = ({ odds }: { odds: MountainOdds }) => {
  const [step, setStep] = useState(FIELDS.indexOf(1000));
  const field = FIELDS[step];
  const fates = expectedFates(field, odds);
  const walked = field - 1 - fates.fallen - fates.imprisoned;
  const stats = [
    { label: "burned", value: fates.fallen, text: FATES.fell.text },
    {
      label: "imprisoned",
      value: fates.imprisoned,
      text: FATES.imprisoned.text,
    },
    { label: "walk home", value: walked, text: "text-[#f2efe8]" },
    { label: "champion", value: 1, text: "text-[#ffd27a]" },
  ];
  return (
    <div className="mt-12">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#f2efe8]/50">
          Lost to the mountain, on average
        </h3>
        <label
          htmlFor="ledges-field"
          className={cn(pixel.pixelText, "text-sm uppercase text-[#ffd27a]")}
        >
          {field.toLocaleString("en-US")} Warriors enter
        </label>
      </div>
      <input
        id="ledges-field"
        type="range"
        min={0}
        max={FIELDS.length - 1}
        step={1}
        value={step}
        onChange={(event) => setStep(Number(event.target.value))}
        aria-valuetext={`${field.toLocaleString("en-US")} Warriors`}
        className="mt-3 w-full accent-[#ff5a3c]"
      />
      <p aria-live="polite" className="mt-3 text-sm text-[#fff3c4]">
        {openingDraw(field)}
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className={cn(
              pixel.frame,
              pixel.stone,
              "flex flex-col-reverse px-4 py-3 text-center",
            )}
          >
            <dt className="mt-1 text-[11px] uppercase tracking-wide text-[#f2efe8]/50">
              {stat.label}
            </dt>
            <dd
              className={cn(
                "text-4xl font-extrabold tabular-nums font-stretch-condensed",
                stat.text,
              )}
            >
              {count(stat.value)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
};

export const Ledges = ({
  odds,
  intro,
  scheduled = false,
}: {
  scheduled?: boolean;
  odds: MountainOdds;
  intro: string;
}) => (
  <div className="mt-10">
    <p className="max-w-xl leading-7 text-[#f2efe8]/65">{intro}</p>
    <div className="mx-auto mt-8 max-w-3xl">
      <p
        className={cn(
          pixel.pixelText,
          "flex items-center justify-center gap-2 text-xs uppercase text-[#ffd27a]",
        )}
      >
        <PixelCrown className="h-4 w-7" />
        The champion never rolls
      </p>
      <ol className="mt-3 space-y-2">
        {LEDGES.map((ledge) => (
          <LedgeRow
            key={ledge.name}
            ledge={ledge}
            odds={oddsFor(odds, ledge)}
          />
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap justify-center gap-5 text-xs font-semibold uppercase tracking-wide">
        <span className="flex items-center gap-2 text-[#ff5a3c]">
          <span aria-hidden className="size-2.5 bg-[#ff5a3c]" /> Burned
        </span>
        <span className="flex items-center gap-2 text-[#b9a7c9]">
          <span aria-hidden className="size-2.5 bg-[#7d6a8c]" /> Forgotten
          Prison
        </span>
        <span className="flex items-center gap-2 text-[#f2efe8]/60">
          <span aria-hidden className="size-2.5 bg-[#5e4c55]" /> Walks away
        </span>
      </div>
      <p className="mt-4 text-center text-xs text-[#f2efe8]/45">
        {scheduled
          ? "Tournament odds · Fixed at scheduling"
          : "Proposed odds, fixed before sign-up opens."}
      </p>
    </div>
    <Losses odds={odds} />
  </div>
);
