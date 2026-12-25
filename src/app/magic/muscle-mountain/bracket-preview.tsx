"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Shuffle, SkipForward } from "lucide-react";
import { BPS, type MountainOdds } from "@/lib/muscle-mountain/bracket";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { useHydrated } from "@/hooks/useHydrated";
import { cn } from "@/lib/utils";
import { fateOf, percent, Portrait } from "./bracket-parts";
import { pixel, PixelCrown } from "./pixel";
import { metalChrome } from "./styles";
import { PreviewMountain } from "./preview-mountain";
import {
  announcement,
  challenges,
  firstDraw,
  loadWarriors,
  previewRounds,
  shuffle,
  type Playback,
} from "./preview";
import motion from "./live/fight.module.css";
import type { FoughtMatch } from "./live/fight-script";

const opening: Playback = { kind: "ready", played: 0 };

const headline = ({ winner, loser, fate, index }: FoughtMatch) => {
  const short = (name: string) =>
    name.startsWith("The ") ? name : name.split(" ")[0];
  const sameName = short(winner.name) === short(loser.name);
  const w = sameName ? winner.name : short(winner.name);
  const l = sameName ? loser.name : short(loser.name);
  if (fate === "fell")
    return `${w} climbs. ${l} burns. The titan bows his head.`;
  if (fate === "imprisoned")
    return `${w} climbs! Guards haul ${l} off to the Forgotten Prison.`;
  return [
    `${w} climbs! ${l} walks away with a bruised ego.`,
    `${w} takes the ledge. ${l} limps home.`,
    `${w} wins! ${l} walks free and swears it was leg day.`,
    `${w} advances. ${l} gets a free trip downhill.`,
  ][index % 4];
};

const lossMessage = (loss: FoughtMatch) => {
  if (loss.fate === "fell") return "Burned. The titan remembers.";
  if (loss.fate === "imprisoned") return "Sent to the Forgotten Prison.";
  return "Out of the running, but free.";
};

export const BracketPreview = ({
  warriors,
  odds,
}: {
  warriors: readonly MountainWarrior[];
  odds: MountainOdds;
}) => {
  const hydrated = useHydrated();
  const [field, setField] = useState(warriors);
  const [draw, setDraw] = useState(firstDraw);
  const [pick, setPick] = useState<MountainWarrior | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [playback, setPlayback] = useState<Playback>(opening);
  const [auto, setAuto] = useState(false);
  const theatre = useRef<HTMLDivElement>(null);
  const rounds = useMemo(
    () => previewRounds(field, odds, draw),
    [field, odds, draw],
  );
  const bouts = rounds.flatMap((round) => round.fights);
  const { played, kind } = playback;
  const active = kind !== "ready" ? bouts[played] : undefined;
  const paused = kind !== "ready" && playback.paused;
  const revealed = played + Number(kind === "fate");
  const finished = played === bouts.length;
  const champion = finished ? bouts[played - 1].winner : null;
  const index = rounds.findLastIndex((round) => round.start <= played);
  const round = rounds[index];
  const end = round.start + round.fights.length;
  const last = rounds[finished ? index : index - 1];
  const loss = bouts.slice(0, revealed).find((fight) => fight.loser === pick);
  const personal = active && (active.first === pick || active.second === pick);

  // Always stop on the round recap in manual mode. A replay, a redraw or
  // pausing cancels the pending beat before any more results are shown.
  useEffect(() => {
    if (paused || finished || loading) return;
    if (kind === "ready" && !auto) return;
    const delay =
      kind === "ready"
        ? 3800
        : kind === "clash"
          ? personal || end === bouts.length
            ? 1600
            : 950
          : personal || end === bouts.length
            ? 3000
            : 1750;
    const timer = window.setTimeout(() => {
      if (kind === "ready")
        setPlayback({ kind: "clash", played, paused: false });
      else if (kind === "clash")
        setPlayback({ kind: "fate", played, paused: false });
      else if (played + 1 === end) {
        setPlayback({ kind: "ready", played: end });
        if (end === bouts.length) setAuto(false);
      } else setPlayback({ kind: "clash", played: played + 1, paused: false });
    }, delay);
    return () => window.clearTimeout(timer);
  }, [
    auto,
    bouts.length,
    end,
    finished,
    kind,
    loading,
    paused,
    personal,
    played,
  ]);

  const focusMountain = () => {
    const box = theatre.current?.getBoundingClientRect();
    if (box && (box.top < 84 || box.bottom > window.innerHeight))
      theatre.current?.scrollIntoView?.({
        block: "start",
        behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)")
          .matches
          ? "instant"
          : "smooth",
      });
  };

  const start = (continuous: boolean) => {
    setAuto(continuous);
    setError("");
    setPlayback({ kind: "clash", played, paused: false });
    focusMountain();
  };

  const summon = async (id?: string) => {
    setError("");
    if (id) {
      focusMountain();
      const existing = field.find((warrior) => warrior.tokenId === id);
      if (existing) {
        setPick(existing);
        return;
      }
    }
    setLoading(true);
    try {
      const newcomers = await loadWarriors(id);
      setField(id ? [newcomers[0], ...field.slice(1)] : newcomers);
      setPick(id ? newcomers[0] : null);
      setDraw(shuffle());
      setPlayback(opening);
      setAuto(false);
    } catch {
      setError("The gate is stuck. Try summoning again.");
    } finally {
      setLoading(false);
    }
  };

  const intro = kind === "ready" && played === 0;
  const recap = last && announcement(last.fights);
  const invitation = pick
    ? `You’re backing ${pick.name} #${pick.tokenId}. The titan is listening.`
    : "Pick a Warrior on the mountain or enter an ID to add your own.";
  return (
    <div className="mt-6" inert={!hydrated}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        {intro ? (
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const value = String(new FormData(form).get("id"))
                .trim()
                .replace(/^#/, "");
              if (!/^\d{1,5}$/.test(value) || Number(value) > 15999) {
                setError("Choose a Warrior ID from 0 to 15,999.");
                return;
              }
              void summon(String(Number(value)));
              form.reset();
            }}
          >
            <input
              name="id"
              aria-label="Warrior ID"
              inputMode="numeric"
              placeholder="Warrior ID"
              required
              disabled={!hydrated || loading}
              className="w-28 border-2 border-[#68424c] bg-[#201218] px-3 py-2 text-base placeholder:text-white/65 focus:border-[#ffd27a]"
            />
            <button
              className={cn(pixel.button, "min-h-9")}
              disabled={!hydrated || loading}
            >
              Preview my Warrior
            </button>
          </form>
        ) : (
          <p
            className={cn(pixel.pixelText, "text-sm uppercase text-[#ffd27a]")}
          >
            {finished
              ? "Climb complete"
              : `Round ${index + 1} of ${rounds.length}`}{" "}
            · {revealed} of {bouts.length} fights
          </p>
        )}
        <button
          type="button"
          onClick={() => void summon()}
          disabled={!hydrated || loading}
          className="flex min-h-11 items-center gap-2 text-sm font-semibold text-[#ffd27a] underline underline-offset-4 disabled:opacity-60"
        >
          <Shuffle size={16} aria-hidden />
          {loading ? "Summoning…" : "Summon New Challengers"}
        </button>
      </div>
      {error && (
        <p className="mt-2 text-[#ff927d]" role="alert">
          {error}
        </p>
      )}
      <div
        ref={theatre}
        className={cn(pixel.frame, "scroll-mt-24 bg-[#201118]")}
      >
        <div
          className={cn(
            pixel.pixelText,
            "flex w-fit items-center bg-[#120a0d] text-xs uppercase",
          )}
        >
          <strong className="bg-[#ffd27a] px-3 py-1 tracking-widest text-[#120a0d]">
            Simulation
          </strong>
          <span className="px-3 text-[#ffd27a]">Tournament odds</span>
        </div>
        <div
          className={cn(
            pixel.stone,
            "flex flex-wrap items-center justify-between gap-3 p-4",
          )}
        >
          <div
            className={cn(
              "min-w-0 grow basis-80",
              !champion && "min-h-[5.75rem] sm:min-h-[4.5rem]",
            )}
            role="status"
            aria-atomic="true"
          >
            {champion ? (
              <div
                className={cn(
                  motion.coronation,
                  "flex items-center gap-4 max-[380px]:flex-col max-[380px]:text-center",
                )}
              >
                <Portrait
                  warrior={champion}
                  fate="climbing"
                  size="size-16 sm:size-20"
                />
                <div>
                  <p
                    className={cn(
                      pixel.pixelText,
                      "text-sm uppercase text-[#ffd27a]",
                    )}
                  >
                    <PixelCrown className="mr-2 inline w-6" />
                    King of Muscle Mountain
                  </p>
                  <h3
                    className={cn(
                      metalChrome,
                      "my-1 break-words text-2xl sm:text-3xl",
                    )}
                  >
                    {champion.name}
                  </h3>
                  <p className="text-sm">Four victories. {recap}</p>
                </div>
              </div>
            ) : (
              <>
                <p
                  className={cn(
                    pixel.pixelText,
                    "text-sm uppercase text-[#ffd27a]",
                  )}
                >
                  {active
                    ? `${round.name} · Fight ${active.index + 1} of ${round.fights.length}`
                    : last
                      ? last.name + " complete"
                      : "The draw"}
                </p>
                <p className="mt-1 text-pretty text-base leading-snug text-[#fff3df]">
                  {active
                    ? kind === "clash"
                      ? `${active.first.name} vs. ${active.second.name}`
                      : headline(active)
                    : (recap ?? invitation)}
                </p>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {kind === "ready" ? (
              <>
                <button
                  type="button"
                  disabled={!hydrated || loading}
                  className={cn(pixel.buttonOn, "min-h-10")}
                  onClick={() => {
                    if (finished) {
                      setDraw(shuffle());
                      setError("");
                      setPlayback(opening);
                      return;
                    }
                    start(false);
                  }}
                >
                  {finished ? "Climb again" : challenges[index]}
                </button>
                {!finished && (
                  <button
                    type="button"
                    className="flex min-h-11 items-center gap-1 text-sm font-semibold"
                    disabled={!hydrated || loading}
                    onClick={() => (auto ? setAuto(false) : start(true))}
                  >
                    {auto ? (
                      <Pause size={16} aria-hidden />
                    ) : (
                      <Play size={16} aria-hidden />
                    )}
                    {auto ? "Stop auto-play" : "Auto-play"}
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!hydrated || loading}
                  className={cn(pixel.button, "min-h-9")}
                  onClick={() => setPlayback({ ...playback, paused: !paused })}
                >
                  {paused ? "Resume" : "Pause"}
                </button>
                <button
                  type="button"
                  disabled={!hydrated || loading}
                  className="flex min-h-11 items-center gap-1 text-sm font-semibold"
                  onClick={() => {
                    setPlayback({ kind: "ready", played: end });
                    setAuto(false);
                  }}
                >
                  <SkipForward size={16} aria-hidden />
                  Skip round
                </button>
              </>
            )}
          </div>
        </div>
        <div className="relative">
          <PreviewMountain
            rounds={rounds}
            active={active}
            revealed={revealed}
            clash={kind === "clash"}
            paused={paused}
            champion={champion}
            selected={pick?.tokenId ?? null}
            onSelect={setPick}
          />
          <p
            className={cn(
              pixel.pixelText,
              "pointer-events-none absolute inset-x-0 bottom-0 bg-black/80 px-2 py-2 text-center text-xs uppercase leading-5 sm:text-sm",
            )}
          >
            {champion ? (
              `16 entered · ${bouts.filter((b) => b.fate === "fell").length} burned · ${bouts.filter((b) => b.fate === "imprisoned").length} imprisoned`
            ) : (
              <>
                <span className="block sm:inline">
                  {round.name} · Loser’s odds
                </span>{" "}
                <span className="text-[#ff927d]">
                  {percent(round.deathBps)} burn
                </span>{" "}
                ·{" "}
                <span className="text-[#d1b5f4]">
                  {percent(round.prisonBps)} Prison
                </span>{" "}
                ·{" "}
                <span className="text-[#a0e3cc]">
                  {percent(BPS - round.deathBps - round.prisonBps)} walk free
                </span>
              </>
            )}
          </p>
        </div>
        <div
          className={cn(
            pixel.stone,
            "flex min-h-20 flex-wrap items-center justify-between gap-2 px-4 py-3",
          )}
        >
          {pick ? (
            <div className="flex min-w-0 items-center gap-3 [overflow-wrap:anywhere]">
              <Portrait
                warrior={pick}
                fate={loss ? fateOf(loss, pick) : "waiting"}
              />
              <div>
                <p
                  className={cn(
                    pixel.pixelText,
                    "text-xs uppercase text-[#ffd27a]",
                  )}
                >
                  {pick === champion
                    ? "Your Warrior wears the crown!"
                    : loss
                      ? lossMessage(loss)
                      : "Rooting for"}
                </p>
                <p>
                  {pick.name} #{pick.tokenId}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#fff3df]">
              Select a Warrior to root for them.{" "}
              <span className="lg:hidden">Swipe a ledge to see more.</span>
            </p>
          )}
          {loss && (
            <button
              type="button"
              className={cn(pixel.button, "max-w-full")}
              onClick={() => setPick(loss.winner)}
            >
              Follow {loss.winner.name}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
