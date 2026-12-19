"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  BPS,
  expectedFates,
  openingDraw,
  type MountainOdds,
  type RoundOdds,
} from "@/lib/muscle-mountain/bracket";
import { pixel, PixelBurned, PixelCrown, PixelLock } from "./pixel";

const LEDGES = [
  { name: "Final", tier: 0 },
  { name: "Semifinals", tier: 1 },
  { name: "Quarterfinals", tier: 2 },
  { name: "Round of 16", tier: 3 },
  { name: "Earlier rounds", tier: 4 },
] as const;

type Ledge = (typeof LEDGES)[number];

const FATES = {
  fell: { cell: "bg-[#ff5a3c]", text: "text-[#ff8466]", label: "Burned" },
  imprisoned: { cell: "bg-[#aa8acf]", text: "text-[#d1b5f4]", label: "Prison" },
  freed: { cell: "bg-[#56897e]", text: "text-[#a0e3cc]", label: "Walk free" },
};

// Field sizes the "Lost to the mountain" slider steps through.
const FIELDS = [32, 33, 48, 64, 100, 250, 500, 1000, 2500, 5000] as const;

const percent = (bps: number) => `${(bps * 100) / BPS}%`;
const count = (value: number) =>
  value.toLocaleString("en-US", { maximumFractionDigits: 1 });

const oddsFor = (odds: MountainOdds, ledge: Ledge): RoundOdds => ({
  deathBps: odds.death[ledge.tier],
  prisonBps: odds.prison[ledge.tier],
});

const LedgeRow = ({ ledge, odds }: { ledge: Ledge; odds: RoundOdds }) => {
  const outcomes = [
    { ...FATES.fell, chance: percent(odds.deathBps) },
    { ...FATES.imprisoned, chance: percent(odds.prisonBps) },
    { ...FATES.freed, chance: percent(BPS - odds.deathBps - odds.prisonBps) },
  ];
  return (
    <li
      className={cn(
        ledge.tier === 0 ? pixel.frameHot : pixel.frame,
        pixel.stone,
      )}
    >
      <div className="bg-[#10080c]/65 px-3 py-3 sm:px-5">
        <div className="grid gap-2 sm:grid-cols-[10rem_1fr] sm:items-center">
          <span
            className={cn(
              pixel.pixelText,
              "text-base uppercase tracking-wide",
              ledge.tier === 0 ? "text-[#ffd27a]" : "text-[#f2efe8]",
            )}
          >
            {ledge.name}
          </span>
          <div>
            <div
              aria-hidden
              className="relative flex h-4 ring-2 ring-[#0b0507]"
            >
              {outcomes.map(({ label, cell, chance }) => (
                <span key={label} className={cell} style={{ width: chance }} />
              ))}
              <span className="absolute inset-0 bg-[linear-gradient(to_right,transparent_calc(100%-2px),#10080c99_0)] bg-size-[5%_100%] shadow-[inset_0_3px_#ffffff30,inset_0_-3px_#0003]" />
            </div>
            <div className="mt-2 flex justify-between gap-1">
              {outcomes.map(({ label, text, chance }) => (
                <span
                  key={label}
                  className={cn(
                    text,
                    "flex flex-col text-xs font-medium min-[380px]:flex-row min-[380px]:items-baseline min-[380px]:gap-1 sm:text-sm",
                  )}
                >
                  <strong className="text-base leading-5 tabular-nums sm:text-lg">
                    {chance}
                  </strong>{" "}
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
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
      label: "Prison rolls",
      value: fates.imprisoned,
      text: FATES.imprisoned.text,
    },
    { label: "walk home", value: walked, text: FATES.freed.text },
    { label: "champion", value: 1, text: "text-[#ffd27a]" },
  ];
  return (
    <div className="mt-12">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#f2efe8]/75">
          Average outcomes by field size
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
        className="mt-3 h-6 w-full cursor-pointer accent-[#ff5a3c]"
      />
      <div
        aria-hidden
        className="flex justify-between text-xs text-[#f2efe8]/70"
      >
        <span>{count(FIELDS[0])}</span>
        <span>{count(FIELDS[FIELDS.length - 1])}</span>
      </div>
      <p aria-live="polite" className="mt-3 text-sm text-[#fff3c4]">
        {openingDraw(field)}
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className={cn(
              pixel.frame,
              pixel.stone,
              "flex flex-col-reverse px-1 py-3 text-center",
            )}
          >
            <dt className="mt-1 text-[11px] uppercase tracking-wide text-[#f2efe8]/75">
              {stat.label}
            </dt>
            <dd
              className={cn(
                "text-3xl sm:text-4xl font-extrabold tabular-nums font-stretch-condensed",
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
    <p className="max-w-3xl leading-7 text-[#f2efe8]/65">{intro}</p>
    <div className="mt-5">
      <div className="mb-6 flex items-center gap-3 text-base text-[#f2efe8] sm:text-lg">
        <PixelBurned className="size-8 shrink-0" />
        <p>
          Lose in the early rounds and you have a{" "}
          <strong className={FATES.fell.text}>{percent(odds.death[4])}</strong>{" "}
          chance of burning. Lose the final and it’s{" "}
          <strong className={FATES.fell.text}>{percent(odds.death[0])}</strong>.
        </p>
      </div>
      <p
        className={cn(
          pixel.pixelText,
          "flex items-center justify-center gap-2 text-xs uppercase text-[#ffd27a]",
        )}
      >
        <PixelCrown className="h-4 w-7" />
        The champion never rolls
      </p>
      <ol className="mt-3 space-y-3">
        {LEDGES.map((ledge) => (
          <LedgeRow
            key={ledge.name}
            ledge={ledge}
            odds={oddsFor(odds, ledge)}
          />
        ))}
      </ol>
      <p className="mt-5 flex items-center justify-center gap-2 text-sm text-[#f2efe8]/80">
        <PixelLock className="size-5 shrink-0" />
        If the Forgotten Prison refuses a Warrior, they walk free.
      </p>
      <p className="mt-2 text-center text-xs text-[#f2efe8]/70">
        {scheduled
          ? "Tournament odds · Fixed at scheduling"
          : "Proposed odds, fixed before sign-up opens."}
      </p>
    </div>
    <Losses odds={odds} />
  </div>
);
