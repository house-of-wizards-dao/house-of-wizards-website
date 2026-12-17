"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Crown, Flame } from "lucide-react";
import {
  roundName,
  type BracketMatch,
  type SeasonBracket,
} from "@/lib/muscle-mountain/bracket";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { cn } from "@/lib/utils";
import { Portrait, fateOf, type Fate } from "../bracket-parts";
import { forgedPlate, metalChrome, metalGold } from "../styles";

// The bracket is drawn as a pyramid: the first round in view at the base,
// each round above it half as wide, the champion at the summit. A whole
// field can be thousands of matches wide, so the base shows SECTION matches
// at a time and BAND rounds stack above it.
const BAND = 4;
const SECTION = 8;

type Picking = {
  selected: string | null;
  onSelect: (tokenId: string) => void;
};

const Fighter = ({
  warrior,
  fate,
  named,
  selected,
  onSelect,
}: Picking & {
  warrior: MountainWarrior;
  fate: Fate;
  named: boolean;
}) => (
  <button
    type="button"
    onClick={() => onSelect(warrior.tokenId)}
    aria-label={`Open ${warrior.name}`}
    title={warrior.name}
    className={cn(
      "flex min-w-0 flex-col items-center gap-1 p-0.5 transition hover:-translate-y-0.5",
      fate === "climbing" && "drop-shadow-[0_0_6px_rgba(255,90,60,0.55)]",
      warrior.tokenId === selected &&
        "bg-[#ff5a3c]/25 ring-2 ring-[#ff5a3c] drop-shadow-[0_0_10px_#ff5a3c]",
    )}
  >
    <Portrait
      warrior={warrior}
      fate={fate}
      size={named ? "size-12" : "size-9"}
    />
    {named ? (
      <span
        className={cn(
          "max-w-28 truncate text-[11px]",
          fate === "climbing" ? "font-semibold" : "text-[#f2efe8]/45",
        )}
      >
        {warrior.name}
      </span>
    ) : null}
  </button>
);

const Empty = ({ label = "?" }: { label?: string }) => (
  <span className="flex size-9 items-center justify-center bg-[#0d0709] font-(family-name:--font-metal) text-xs uppercase text-[#f2efe8]/30 shadow-[inset_0_2px_4px_rgba(0,0,0,0.8)]">
    {label}
  </span>
);

const MatchBox = ({
  match,
  named,
  ...picking
}: Picking & {
  match: BracketMatch<MountainWarrior> | undefined;
  named: boolean;
}) => (
  <div
    className={cn(
      forgedPlate,
      "flex items-start justify-center gap-1.5 px-2.5 py-1.5",
    )}
  >
    {[
      "left-1 top-1",
      "right-1 top-1",
      "left-1 bottom-1",
      "right-1 bottom-1",
    ].map((corner) => (
      <span
        key={corner}
        aria-hidden
        className={cn(
          "absolute size-1 rounded-full bg-[#b7a9b0] shadow-[0_1px_0_#000]",
          corner,
        )}
      />
    ))}
    {!match ? (
      <>
        <Empty />
        <Empty />
      </>
    ) : match.kind === "bye" ? (
      <>
        <Fighter
          warrior={match.warrior}
          fate="climbing"
          named={named}
          {...picking}
        />
        <Empty label="bye" />
      </>
    ) : (
      <>
        <Fighter
          warrior={match.first}
          fate={
            match.kind === "fought" ? fateOf(match, match.first) : "waiting"
          }
          named={named}
          {...picking}
        />
        <span
          aria-hidden
          className={cn(
            "self-center font-(family-name:--font-metal) text-[#ff5a3c] drop-shadow-[0_0_4px_#ff3b1f]",
            named ? "text-lg" : "text-xs",
          )}
        >
          vs
        </span>
        <Fighter
          warrior={match.second}
          fate={
            match.kind === "fought" ? fateOf(match, match.second) : "waiting"
          }
          named={named}
          {...picking}
        />
      </>
    )}
  </div>
);

// The lines joining one match to the two below it that feed it.
const Fork = ({ joins }: { joins: boolean }) => (
  <div aria-hidden className="relative h-7">
    <span className="absolute left-1/2 top-0 h-1/2 w-0.5 -translate-x-1/2 bg-[#ff5a3c] shadow-[0_0_6px_#ff3b1f]" />
    {joins ? (
      <>
        <span className="absolute left-1/4 right-1/4 top-1/2 h-0.5 bg-[#ff5a3c] shadow-[0_0_6px_#ff3b1f]" />
        <span className="absolute left-1/4 top-1/2 h-1/2 w-0.5 -translate-x-1/2 bg-[#ff5a3c] shadow-[0_0_6px_#ff3b1f]" />
        <span className="absolute right-1/4 top-1/2 h-1/2 w-0.5 translate-x-1/2 bg-[#ff5a3c] shadow-[0_0_6px_#ff3b1f]" />
      </>
    ) : null}
  </div>
);

const Ledge = ({
  name,
  count,
  children,
}: {
  name: string;
  count: number;
  children: React.ReactNode;
}) => (
  <div className="grid grid-cols-[8rem_1fr] items-center">
    {name ? (
      <h3 className={`${metalChrome} pr-4 text-right text-base leading-tight`}>
        {name}
      </h3>
    ) : (
      <span />
    )}
    <ol
      aria-hidden={name ? undefined : true}
      className="grid"
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      {children}
    </ol>
  </div>
);

export const BracketTree = ({
  bracket,
  ...picking
}: Picking & {
  bracket: SeasonBracket<MountainWarrior>;
}) => {
  const { rounds: totalRounds, size } = bracket.shape;
  const matchesIn = (round: number) => size >> round;
  const [start, setStart] = useState(Math.max(1, totalRounds - BAND + 1));
  const [section, setSection] = useState(0);
  const sections = Math.max(1, Math.ceil(matchesIn(start) / SECTION));
  const current = Math.min(section, sections - 1);
  const first = current * SECTION;
  const width = Math.min(SECTION, matchesIn(start) - first);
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

  return (
    <section aria-labelledby="full-bracket" className="mt-16">
      <h2 id="full-bracket" className={`${metalChrome} text-4xl tracking-wide`}>
        The full bracket
      </h2>
      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          <span className="text-[#f2efe8]/60">Base of the pyramid</span>
          <select
            value={start}
            onChange={(event) => {
              setStart(Number(event.target.value));
              setSection(0);
            }}
            className={cn(forgedPlate, "px-3 py-2 text-[#f2efe8]")}
          >
            {Array.from({ length: totalRounds }, (_, index) => index + 1).map(
              (round) => (
                <option key={round} value={round}>
                  {roundName(totalRounds, round)}
                </option>
              ),
            )}
          </select>
        </label>
        {sections > 1 ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous section"
              disabled={current === 0}
              onClick={() => setSection(current - 1)}
              className={cn(
                forgedPlate,
                "p-2 hover:brightness-125 disabled:opacity-30",
              )}
            >
              <ChevronLeft aria-hidden className="size-4" />
            </button>
            <span className="tabular-nums text-[#f2efe8]/70">
              Section {current + 1} of {sections.toLocaleString("en-US")}
            </span>
            <button
              type="button"
              aria-label="Next section"
              disabled={current === sections - 1}
              onClick={() => setSection(current + 1)}
              className={cn(
                forgedPlate,
                "p-2 hover:brightness-125 disabled:opacity-30",
              )}
            >
              <ChevronRight aria-hidden className="size-4" />
            </button>
          </div>
        ) : null}
      </div>

      <div className="mt-6 overflow-x-auto pb-4">
        <div className="relative isolate min-w-[52rem] py-6">
          <div
            aria-hidden
            className="absolute left-[8rem] right-0 bottom-0 top-10 -z-10 bg-linear-to-b from-[#5a1420]/45 via-[#2a1016]/40 to-transparent [clip-path:polygon(50%_0,100%_100%,0_100%)]"
          />
          <div
            aria-hidden
            className="absolute left-[calc(50%+4rem)] top-0 -z-10 h-72 w-[36rem] -translate-x-1/2 bg-[radial-gradient(closest-side,rgba(255,90,60,0.22),transparent)]"
          />
          {/* The summit */}
          <div className="grid grid-cols-[8rem_1fr]">
            <span />
            <div className="flex flex-col items-center gap-1">
              {showsFinal ? (
                <>
                  <Crown
                    aria-hidden
                    className="size-8 fill-[#ffd27a]/30 text-[#ffd27a] drop-shadow-[0_0_8px_#ffb43c]"
                  />
                  {bracket.champion ? (
                    <>
                      <div className="flex items-end gap-3">
                        <Flame
                          aria-hidden
                          className="size-7 animate-pulse fill-[#ff5a3c]/40 text-[#ff5a3c] drop-shadow-[0_0_8px_#ff3b1f]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            bracket.champion &&
                            picking.onSelect(bracket.champion.tokenId)
                          }
                          aria-label={`Open ${bracket.champion.name}`}
                          className={cn(
                            "p-1 ring-2 ring-[#ffd27a] shadow-[0_0_24px_rgba(255,180,60,0.6)] transition hover:-translate-y-0.5",
                            bracket.champion.tokenId === picking.selected &&
                              "ring-[#ff5a3c]",
                          )}
                        >
                          <Portrait
                            warrior={bracket.champion}
                            fate="climbing"
                            size="size-20"
                          />
                        </button>
                        <Flame
                          aria-hidden
                          className="size-7 animate-pulse fill-[#ff5a3c]/40 text-[#ff5a3c] drop-shadow-[0_0_8px_#ff3b1f]"
                        />
                      </div>
                      <div
                        className={cn(
                          forgedPlate,
                          "mt-1 px-6 py-1.5 text-center [clip-path:polygon(8%_0,92%_0,100%_100%,0_100%)]",
                        )}
                      >
                        <p className={`${metalGold} text-2xl leading-none`}>
                          Champion
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-[#f2efe8]">
                          {bracket.champion.name}
                        </p>
                      </div>
                    </>
                  ) : (
                    <span className={`${metalGold} text-xl`}>
                      The summit awaits
                    </span>
                  )}
                </>
              ) : (
                <span className={`${metalChrome} text-xl`}>
                  Climbs on to the {roundName(totalRounds, top.round + 1)}
                </span>
              )}
            </div>
          </div>

          {[...tiers].reverse().map((tier, index, shown) => {
            const known = bracket.rounds.find((r) => r.round === tier.round);
            const below = shown[index + 1];
            return (
              <div key={tier.round}>
                <Ledge name="" count={tier.count}>
                  {Array.from({ length: tier.count }, (_, i) => (
                    <li key={i}>
                      <Fork joins={false} />
                    </li>
                  ))}
                </Ledge>
                <Ledge
                  name={roundName(totalRounds, tier.round)}
                  count={tier.count}
                >
                  {Array.from(
                    { length: tier.count },
                    (_, i) => tier.from + i,
                  ).map((matchIndex) => (
                    <li key={matchIndex} className="flex justify-center px-1">
                      <MatchBox
                        match={known?.matches[matchIndex]}
                        named={tier.count <= 2}
                        {...picking}
                      />
                    </li>
                  ))}
                </Ledge>
                {below ? (
                  <Ledge name="" count={tier.count}>
                    {Array.from({ length: tier.count }, (_, i) => (
                      <li key={i}>
                        <Fork joins />
                      </li>
                    ))}
                  </Ledge>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
      <p className="text-xs text-[#f2efe8]/45">
        Winners climb up a ledge. Click any Warrior to see its whole climb.
      </p>
    </section>
  );
};
