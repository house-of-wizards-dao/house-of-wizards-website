"use client";

import { useMemo, useState } from "react";
import { buildBracket, type MountainOdds } from "@/lib/muscle-mountain/bracket";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { FightFeed, percent } from "./bracket-parts";
import { MountainStage } from "./live/bracket-tree";
import type { FateLines } from "./lore";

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

export const BracketPreview = ({
  warriors,
  odds,
  fates,
}: {
  warriors: readonly MountainWarrior[];
  odds: MountainOdds;
  fates: FateLines;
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

      <MountainStage
        bracket={bracket}
        start={1}
        first={0}
        width={bracket.shape.size / 2}
        selected={null}
      />

      {lastFought ? <FightFeed round={lastFought} fates={fates} /> : null}
    </div>
  );
};
