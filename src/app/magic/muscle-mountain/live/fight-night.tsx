"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BPS,
  fateForRoll,
  type BracketRound,
  type LoserFate,
  type RoundOdds,
} from "@/lib/muscle-mountain/bracket";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { cn } from "@/lib/utils";
import { percent } from "../bracket-parts";
import type { FateLines, FightLines } from "../lore";
import { PixelBars, PixelFlame, PixelImpact, pixel } from "../pixel";
import { metalChrome } from "../styles";
import {
  beatDurationMs,
  fightScript,
  type Beat,
  type Corner,
  type FoughtMatch,
} from "./fight-script";
import motion from "./fight.module.css";
import { CopyLink, fightLink } from "./share";
import { FightResult, type ReplayContext } from "./fight-result";
import { ThemeSong } from "./theme-song";

const SPEEDS = [0.75, 1, 2, 4] as const;
type Speed = (typeof SPEEDS)[number];

const METER_CELLS = 50;

// Gold sparks drifting up around an ascending winner, in percent across.
const SPARKS = [
  { left: 8, delay: 0 },
  { left: 30, delay: 0.5 },
  { left: 52, delay: 0.2 },
  { left: 74, delay: 0.8 },
  { left: 92, delay: 0.35 },
] as const;

const FATE_STYLE: Record<
  LoserFate,
  { cell: string; text: string; label: string }
> = {
  fell: { cell: "bg-[#ff5a3c]", text: "text-[#ff5a3c]", label: "Burned" },
  imprisoned: {
    cell: "bg-[#7d6a8c]",
    text: "text-[#b9a7c9]",
    label: "Imprisoned",
  },
  freed: { cell: "bg-[#4a3a42]", text: "text-[#f2efe8]", label: "Walks away" },
};

const isFought = (
  match: BracketRound<MountainWarrior>["matches"][number],
): match is FoughtMatch => match.kind === "fought";

// The loser's roll as a strip of cells coloured by fate. While the mountain
// "decides" the marker sweeps; then it lands on the roll the chain made.
const FateMeter = ({
  odds,
  roll,
  refused,
}: {
  refused?: boolean;
  odds: RoundOdds;
  roll: number | null;
}) => {
  const landed = roll === null ? null : fateForRoll(roll, odds);
  const landedCell =
    roll === null ? -1 : Math.floor((roll * METER_CELLS) / BPS);
  const freeBps = BPS - odds.deathBps - odds.prisonBps;
  return (
    <div className="mx-auto mt-6 max-w-xl">
      <div className="relative">
        <div className="flex gap-px bg-[#0b0507] p-1">
          {Array.from({ length: METER_CELLS }, (_, cell) => {
            const fate = fateForRoll((cell * BPS) / METER_CELLS, odds);
            return (
              <span
                key={cell}
                className={cn(
                  "h-5 flex-1",
                  FATE_STYLE[fate].cell,
                  cell === landedCell && "bg-[#fff3c4]",
                  cell === landedCell && motion.landed,
                )}
              />
            );
          })}
        </div>
        <span
          aria-hidden
          className={cn(
            "absolute -top-3 h-0 w-0 -translate-x-1/2 border-x-[6px] border-t-[8px] border-x-transparent border-t-[#fff3c4]",
            roll === null && motion.sweep,
          )}
          style={roll === null ? undefined : { left: `${(roll / BPS) * 100}%` }}
        />
      </div>
      <p
        className={cn(
          pixel.pixelText,
          "mt-2 flex justify-between text-[11px] uppercase",
        )}
      >
        <span className="text-[#ff5a3c]">{percent(odds.deathBps)} burn</span>
        <span className="text-[#b9a7c9]">{percent(odds.prisonBps)} prison</span>
        <span className="text-[#f2efe8]/60">{percent(freeBps)} walk</span>
      </p>
      {landed ? (
        <p
          className={cn(
            pixel.pixelText,
            "mt-3 text-center text-3xl font-bold uppercase [text-shadow:3px_3px_0_#000]",
            FATE_STYLE[landed].text,
          )}
        >
          {refused ? "Prison refused · Walks away" : FATE_STYLE[landed].label}
        </p>
      ) : null}
    </div>
  );
};

const motionFor = (
  beat: Beat,
  corner: Corner,
  won: boolean,
  fate: LoserFate,
) => {
  const lunge = corner === "first" ? motion.lungeRight : motion.lungeLeft;
  switch (beat.kind) {
    case "intro":
      return corner === "first" ? motion.enterLeft : motion.enterRight;
    case "rivalry":
      return "";
    case "entrance":
      return beat.corner === corner ? motion[beat.move] : "";
    case "exchange":
      return beat.attacker === corner ? lunge : motion.shake;
    case "finish":
      return won ? lunge : motion.knocked;
    case "spin":
      return won ? motion.ascend : "translate-y-3 -rotate-12 grayscale-[0.6]";
    case "land":
      if (won) return motion.ascended;
      return fate === "fell"
        ? motion.burn
        : fate === "freed"
          ? motion.walkOff
          : "grayscale-[0.6]";
  }
};

const Fighter = ({
  warrior,
  corner,
  beat,
  beatKey,
  won,
  fate,
  onSelect,
}: {
  warrior: MountainWarrior;
  corner: Corner;
  beat: Beat;
  beatKey: string;
  won: boolean;
  fate: LoserFate;
  onSelect?: (tokenId: string) => void;
}) => {
  const hit =
    (beat.kind === "exchange" && beat.attacker !== corner) ||
    (beat.kind === "finish" && !won);
  const ascending = won && (beat.kind === "spin" || beat.kind === "land");
  const landed = beat.kind === "land" && !won;
  return (
    <div className="flex min-w-0 flex-col items-center">
      <div
        key={beatKey}
        className={cn("relative", motionFor(beat, corner, won, fate))}
        style={
          landed && fate === "freed"
            ? ({
                "--exit": corner === "first" ? "-96px" : "96px",
              } as React.CSSProperties)
            : undefined
        }
      >
        {/* Warrior portraits come from the Forgotten Runes image API. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={warrior.imageUrl}
          alt=""
          className={cn(
            ascending ? pixel.frameGold : pixel.frame,
            "size-28 bg-[#1c1014] [image-rendering:pixelated] sm:size-40",
            corner === "first" && "-scale-x-100",
          )}
        />
        {hit ? (
          <PixelImpact
            className={cn(
              motion.impact,
              "absolute left-1/2 top-1/3 size-16 -translate-x-1/2",
            )}
          />
        ) : null}
        {ascending ? (
          // The winner rises toward the summit in a shaft of light.
          <span aria-hidden className="pointer-events-none absolute inset-0">
            <span
              className={cn(
                motion.beam,
                "absolute -inset-x-4 -top-32 bottom-0 -z-10 bg-[linear-gradient(180deg,transparent,#ffd27a66_55%,#fff3c499)]",
              )}
            />
            {SPARKS.map((spark) => (
              <span
                key={spark.left}
                className={motion.spark}
                style={
                  {
                    left: `${spark.left}%`,
                    "--delay": `${spark.delay}s`,
                  } as React.CSSProperties
                }
              />
            ))}
          </span>
        ) : null}
        {landed && fate === "fell" ? (
          <span className="absolute inset-x-0 bottom-0 flex justify-around">
            <PixelFlame className="h-12 w-10" />
            <PixelFlame className="h-16 w-12" />
            <PixelFlame className="h-12 w-10" />
          </span>
        ) : null}
        {landed && fate === "imprisoned" ? (
          <span className="absolute inset-0 overflow-hidden">
            <PixelBars className={cn(motion.barsDrop, "size-full")} />
          </span>
        ) : null}
      </div>
      <button
        type="button"
        disabled={!onSelect}
        onClick={() => onSelect?.(warrior.tokenId)}
        className={cn(
          pixel.pixelText,
          "mt-3 w-full max-w-40 truncate text-sm text-[#f2efe8] enabled:hover:text-[#ff8a5c]",
        )}
      >
        {warrior.name}
      </button>
    </div>
  );
};

const Stage = ({
  captionRef,
  match,
  beats,
  beat,
  odds,
  beatKey,
  onSelect,
}: {
  match: FoughtMatch;
  beats: readonly Beat[];
  captionRef: React.Ref<HTMLParagraphElement>;
  beat: number;
  odds: RoundOdds;
  beatKey: string;
  onSelect?: (tokenId: string) => void;
}) => {
  const current = beats[beat];
  const showMeter = current.kind === "spin" || current.kind === "land";
  return (
    <>
      <div className="mt-6 flex items-end justify-center gap-6 sm:gap-16">
        {(["first", "second"] as const).map((corner) => {
          const warrior = match[corner];
          return (
            <Fighter
              key={corner}
              warrior={warrior}
              corner={corner}
              beat={current}
              beatKey={beatKey}
              won={warrior === match.winner}
              fate={match.fate}
              onSelect={onSelect}
            />
          );
        })}
      </div>
      <p
        ref={captionRef}
        className={cn(
          pixel.pixelText,
          "mx-auto mt-6 min-h-28 max-w-2xl sm:min-h-14 text-center text-lg text-[#fff3c4]",
        )}
      >
        {current.line}
      </p>
      {/* Hold the meter's space so the stage doesn't jump when it appears. */}
      <div className="min-h-36">
        {showMeter ? (
          <FateMeter
            odds={odds}
            refused={match.prisonRefused}
            roll={current.kind === "land" ? current.roll : null}
          />
        ) : null}
      </div>
    </>
  );
};

// Start the beat clock when both portraits decode. A slow image host
// cannot hold a viewer at the gate indefinitely.
const usePortraits = (first?: string, second?: string) => {
  const key = JSON.stringify([first, second]);
  const [ready, setReady] = useState("");
  useEffect(() => {
    if (!first || !second) return;
    let active = true;
    const done = () => {
      if (active) setReady(key);
    };
    const timer = setTimeout(done, 4000);
    void Promise.allSettled(
      [first, second].map((src) => {
        const image = new Image();
        image.src = src;
        return image.decode?.();
      }),
    ).then(done);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [first, second, key]);
  return !first || !second || ready === key;
};

// A spectator may be reading the clock or managing a wallet above the stage.
const useStageVisibility = (single: boolean, ready: boolean) => {
  const stage = useRef<HTMLDivElement>(null);
  const [caption, setCaption] = useState<HTMLParagraphElement | null>(null);
  const [visible, setVisible] = useState(
    typeof IntersectionObserver === "undefined",
  );
  // On short screens a shared link can open with the commentary below the fold.
  // Align once, after portrait loading gives the stage its full height.
  useEffect(() => {
    const target = stage.current;
    if (
      single &&
      ready &&
      target &&
      !window.scrollY &&
      target.getBoundingClientRect().bottom > window.innerHeight
    )
      target.scrollIntoView({ block: "end", behavior: "instant" });
  }, [single, ready]);

  useEffect(() => {
    if (!caption) return;
    // Observe the text itself so a short landscape screen can still play.
    const threshold = 0.65;
    let inView = typeof IntersectionObserver === "undefined";
    const update = () => setVisible(inView && !document.hidden);
    const observer = inView
      ? null
      : new IntersectionObserver(
          ([entry]) => {
            inView = entry.intersectionRatio >= threshold;
            update();
          },
          { threshold },
        );
    observer?.observe(caption);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [caption]);
  return { stage, visible, setCaption };
};

const RoundReplay = ({
  round,
  lines,
  fates,
  startAt,
  base,
  single,
  context,
  onSelect,
}: {
  round: BracketRound<MountainWarrior>;
  lines: FightLines;
  fates: FateLines;
  // Match index to open on, from a "watch this fight" request.
  startAt: number | null;
  base?: string;
  single?: boolean;
  context?: ReplayContext;
  onSelect?: (tokenId: string) => void;
}) => {
  const fights = round.matches.filter(isFought);
  const settling = round.matches.some((m) => m.kind === "pending");
  const [at, setAt] = useState(() =>
    startAt === null
      ? 0
      : Math.max(
          0,
          fights.findIndex((fight) => fight.index === startAt),
        ),
  );
  const [beat, setBeat] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<Speed>(1);
  const match = fights.at(at);
  // The bracket is rebuilt on every poll, so key the script on the seed
  // rather than the match object.
  const seed = match?.seed;
  const beats = useMemo(
    () =>
      match
        ? fightScript(match, lines, fates, {
            round: round.round,
            previous: context?.bracket.rounds[round.round - 2],
          })
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seed, lines, fates, round.round],
  );
  const current = beats.at(beat);
  const hold =
    single ||
    (context &&
      (match?.fate === "fell" || round.round === context.bracket.shape.rounds));
  const ready = usePortraits(match?.first.imageUrl, match?.second.imageUrl);
  const { stage, visible, setCaption } = useStageVisibility(!!single, ready);

  useEffect(() => {
    if (
      !visible ||
      !playing ||
      !current ||
      !ready ||
      (hold && current.kind === "land")
    )
      return;
    const timer = setTimeout(
      () => {
        if (beat + 1 < beats.length) setBeat(beat + 1);
        else {
          setAt(at + 1);
          setBeat(0);
        }
      },
      beatDurationMs(current) / speed,
    );
    return () => clearTimeout(timer);
  }, [visible, playing, current, beat, beats.length, at, speed, ready, hold]);

  const jump = (next: number) => {
    setAt(Math.max(0, Math.min(next, fights.length)));
    setBeat(0);
  };

  const fate = current?.kind === "land" ? match?.fate : undefined;

  // On small screens the roll and ceremony can both be below the fold.
  // Only move a standalone replay when its fighters are still in view.
  useEffect(() => {
    if (!single || !fate || !stage.current) return;
    const bounds = stage.current.getBoundingClientRect();
    if (
      bounds.top > window.innerHeight / 3 &&
      bounds.top < window.innerHeight &&
      bounds.bottom > window.innerHeight
    )
      stage.current.scrollIntoView({
        block: "start",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }, [single, fate, stage]);

  return (
    <div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className={cn(pixel.pixelText, "text-sm text-[#f2efe8]/70")}>
          {match
            ? `Fight ${(at + 1).toLocaleString("en-US")} of ${fights.length.toLocaleString("en-US")}`
            : `${fights.length.toLocaleString("en-US")} ${fights.length === 1 ? "fight" : "fights"} replayed`}
        </p>
        {match && base && (
          <CopyLink
            href={fightLink(base, round.round, match.index)}
            label="Copy fight link"
          />
        )}
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            className={pixel.button}
            disabled={at === 0 && beat === 0}
            onClick={() => jump(at - (beat === 0 ? 1 : 0))}
          >
            Back
          </button>
          <button
            type="button"
            className={pixel.button}
            disabled={!match}
            onClick={() => {
              if (hold && fate) {
                jump(at);
                setPlaying(true);
              } else setPlaying((p) => !p);
            }}
          >
            {hold && fate ? "Watch again" : playing ? "Pause" : "Play"}
          </button>
          <button
            type="button"
            className={pixel.button}
            disabled={!match}
            hidden={single}
            onClick={() => jump(at + 1)}
          >
            Next fight
          </button>
          {SPEEDS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={speed === value}
              className={speed === value ? pixel.buttonOn : pixel.button}
              onClick={() => setSpeed(value)}
            >
              ×{value}
            </button>
          ))}
          <button
            type="button"
            className={pixel.button}
            disabled={!match}
            onClick={() =>
              single || round.round === context?.bracket.shape.rounds
                ? setBeat(beats.length - 1)
                : jump(fights.length)
            }
          >
            Skip to end
          </button>
        </div>
      </div>
      <div ref={stage} className="overflow-x-clip scroll-mt-8">
        {match && current && !ready ? (
          <p className="py-16 text-center" role="status">
            Warming up…
          </p>
        ) : match && current ? (
          <Stage
            captionRef={setCaption}
            match={match}
            beats={beats}
            beat={beat}
            odds={round}
            beatKey={`${at}-${beat}`}
            onSelect={onSelect}
          />
        ) : (
          <div className="py-16 text-center">
            <p className={cn(pixel.pixelText, "text-lg text-[#f2efe8]/80")}>
              {settling
                ? "That's every fight settled so far. The next ones start as soon as the chain catches up."
                : `That's the whole ${round.name}.`}
            </p>
            <button
              type="button"
              className={cn(pixel.button, "mt-5")}
              onClick={() => {
                jump(0);
                setPlaying(true);
              }}
            >
              Watch again
            </button>
          </div>
        )}
      </div>
      {match && fate && ready && hold && context && (
        <FightResult context={context} match={match} round={round.round} />
      )}
      <p role="status" className="sr-only">
        {match && fate ? current?.line : ""}
      </p>
    </div>
  );
};

// Replays settled fights one at a time for whoever opens the page, so a round
// that resolved while they were away still plays out like a show. Every result
// comes from the chain; only the commentary is invented.
// A request to replay one fight, e.g. from My Warriors. A new id replays it
// again even if it is the same fight.
export type FightCue = { id: number; round: number; matchIndex: number };

export const FightNight = ({
  rounds,
  lines,
  fates,
  cue,
  base,
  single,
  context,
  onSelect,
}: {
  rounds: readonly BracketRound<MountainWarrior>[];
  lines: FightLines;
  fates: FateLines;
  cue?: FightCue | null;
  base?: string;
  single?: boolean;
  context?: ReplayContext;
  onSelect?: (tokenId: string) => void;
}) => {
  const watchable = rounds.filter((r) => r.matches.some(isFought));
  // Start on the newest round the viewer can watch, then stay on it: a round
  // that settles mid-replay offers itself instead of yanking the stage away.
  const [opening, setOpening] = useState(() => watchable.at(-1)?.round ?? null);
  if (opening === null && watchable.length)
    setOpening(watchable[watchable.length - 1].round);
  const [picked, setPicked] = useState<number | null>(null);
  // A new cue picks its round, as derived state rather than an effect.
  const [cued, setCued] = useState<FightCue | null>(null);
  if (cue && cue.id !== cued?.id) {
    setCued(cue);
    setPicked(cue.round);
  }
  const showing = watchable.find((r) => r.round === (picked ?? opening));
  if (!showing) return null;
  return (
    <section
      aria-labelledby="fight-night"
      className={cn(pixel.frameHot, pixel.sky, "mt-16 p-5 sm:p-8")}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2
          id="fight-night"
          className={`${metalChrome} scroll-mt-28 text-4xl tracking-wide`}
        >
          Fight Night: {showing.name}
        </h2>
        <ThemeSong />
        {watchable.length > 1 ? (
          <div
            role="tablist"
            aria-label="Replay a round"
            className="flex flex-wrap gap-1"
          >
            {watchable.map((r) => (
              <button
                key={r.round}
                type="button"
                role="tab"
                aria-selected={r.round === showing.round}
                className={
                  r.round === showing.round ? pixel.buttonOn : pixel.button
                }
                onClick={() => setPicked(r.round)}
              >
                {r.name}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <p className="mt-2 text-sm text-[#f2efe8]/55">
        A replay of fights already settled on chain. The moves are made up; the
        results are not.
      </p>
      <RoundReplay
        key={`${showing.round}-${cued?.id ?? 0}`}
        round={showing}
        base={base}
        single={single}
        context={context}
        lines={lines}
        fates={fates}
        startAt={cued?.round === showing.round ? cued.matchIndex : null}
        onSelect={onSelect}
      />
    </section>
  );
};
