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
import { pixel, PixelBurned, PixelCrown } from "./pixel";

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

const FIELDS = [32, 33, 48, 64, 100, 250, 500, 1000, 2500, 5000] as const;

const percent = (bps: number) => `${(bps * 100) / BPS}%`;
const count = (value: number) =>
  value.toLocaleString("en-US", { maximumFractionDigits: 2 });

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

const TournamentPreview = ({ odds }: { odds: MountainOdds }) => {
  const [field, setField] = useState(1000);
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
    <div id="ledges-field" className="mt-12">
      <h3
        className={cn(
          pixel.pixelText,
          "text-xl uppercase text-[#ffd27a] sm:text-2xl",
        )}
      >
        How many make it home?
      </h3>
      <p className="mt-2 text-[#f2efe8]/80">
        Choose how many Warriors enter to see the average results. Prison rolls
        include Warriors turned away at the gate. If the Forgotten Prison
        refuses a Warrior, they walk free.
      </p>
      <fieldset className="mt-5">
        <legend className="text-sm font-bold uppercase tracking-wide text-[#f2efe8]">
          How many Warriors enter?
        </legend>
        <div className="mt-2 grid grid-cols-5 gap-1.5 lg:grid-cols-10">
          {FIELDS.map((size) => (
            <label key={size} className="cursor-pointer">
              <input
                type="radio"
                name="preview-entrants"
                value={size}
                checked={size === field}
                onChange={() => setField(size)}
                className="peer sr-only"
              />
              <span className="flex min-h-11 items-center justify-center border-2 border-[#60444c] bg-[#29191f] text-sm font-bold tabular-nums text-[#f2efe8] hover:border-[#ffd27a] peer-checked:border-[#fff3c4] peer-checked:bg-[#ffd27a] peer-checked:text-[#150b0f] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white sm:text-base">
                {count(size)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div aria-live="polite" aria-atomic="true">
        <p className="mt-6 text-center text-lg font-bold text-[#ffd27a]">
          {count(field)} Warriors enter
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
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
        <p className="mt-4 text-sm text-[#f2efe8]/80">
          <strong className="text-[#fff3c4]">Opening draw</strong>
          {" · "}
          {openingDraw(field)}
        </p>
      </div>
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
      <p className="mt-5 text-center text-xs text-[#f2efe8]/70">
        {scheduled
          ? "Tournament odds · Fixed at scheduling"
          : "Proposed odds, fixed before sign-up opens."}
      </p>
    </div>
    <TournamentPreview odds={odds} />
  </div>
);
