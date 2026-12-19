"use client";

import { useEffect } from "react";
import { CopyLink, fightLink } from "./share";
import type { useFavorites } from "./favorites";
import { Poster } from "./poster";
import { tributeFor } from "@/lib/muscle-mountain/warriors";
import { X } from "lucide-react";
import type { WarriorPath } from "@/lib/muscle-mountain/live-bracket";
import { cn } from "@/lib/utils";
import { OddsLabel, Portrait, type Fate } from "../bracket-parts";
import { pixel } from "../pixel";
import { metalChrome } from "../styles";

type Step = WarriorPath["steps"][number];

type Standing = {
  label: string;
  fate: Fate;
  tone: string;
};

const standingOf = (path: WarriorPath, totalRounds: number): Standing => {
  const last = path.steps.at(-1);
  if (!last)
    return {
      label: "Entered · Waiting for the draw",
      fate: "waiting",
      tone: "text-[#f2efe8]/70",
    };
  switch (last.result) {
    case "fell":
      return { label: "Burned", fate: "fallen", tone: "text-[#ff5a3c]" };
    case "imprisoned":
      return {
        label: "Sent to the Forgotten Prison",
        fate: "jailed",
        tone: "text-[#b9a7c9]",
      };
    case "freed":
      return { label: "Walked away", fate: "out", tone: "text-[#f2efe8]/60" };
    case "pending":
      return {
        label: "Next fight drawn",
        fate: "waiting",
        tone: "text-[#ffd27a]",
      };
    case "won":
    case "bye":
      return last.round === totalRounds
        ? {
            label: "Champion of Muscle Mountain",
            fate: "climbing",
            tone: "text-[#ffd27a]",
          }
        : { label: "Still climbing", fate: "climbing", tone: "text-[#f2efe8]" };
  }
};

const stepText: Record<Step["result"], string> = {
  won: "Won",
  bye: "Bye",
  pending: "Up next",
  fell: "Lost · burned",
  imprisoned: "Lost · imprisoned",
  freed: "Lost · walked away",
};

const stepTone: Record<Step["result"], string> = {
  won: "text-[#f2efe8]",
  bye: "text-[#f2efe8]/60",
  pending: "text-[#ffd27a]",
  fell: "text-[#ff5a3c]",
  imprisoned: "text-[#b9a7c9]",
  freed: "text-[#f2efe8]/60",
};

export const WarriorCard = ({
  path,
  registration,
  season,
  championId,
  aborted,
  base,
  favorites,
  totalRounds,
  onClose,
  onSelect,
}: {
  path: WarriorPath;
  registration?: string;
  season: number;
  championId?: string;
  aborted: boolean;
  base: string;
  favorites: ReturnType<typeof useFavorites>;
  totalRounds: number;
  onClose: () => void;
  onSelect: (tokenId: string) => void;
}) => {
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  const last = path.steps.at(-1);
  const stopped =
    aborted && (!last || last.result === "won" || last.result === "bye");
  const standing: Standing = stopped
    ? { label: "Climb stopped", fate: "out", tone: "text-[#ffd27a]" }
    : standingOf(path, totalRounds);
  const toChampion = championId && last?.opponent?.tokenId === championId;
  const wins = path.steps.filter((step) => step.result === "won").length;
  const byes = path.steps.filter((step) => step.result === "bye").length;
  const highest = path.steps.at(-1)?.name ?? "Base camp";

  return (
    <aside
      aria-label={`${path.warrior.name}'s climb`}
      className={cn(
        pixel.stone,
        "fixed inset-y-0 right-0 z-50 flex w-full flex-col overflow-y-auto p-6 shadow-[-8px_0_0_0_#0b0507,-12px_0_0_0_#ff5a3c] sm:w-[26rem]",
      )}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className={cn(pixel.button, "self-end")}
      >
        <X aria-hidden className="size-5" />
      </button>
      <div className="flex items-center gap-4">
        <Portrait warrior={path.warrior} fate={standing.fate} size="size-24" />
        <div>
          <h2 className={`${metalChrome} text-2xl leading-tight`}>
            {path.warrior.name}
          </h2>
          <p className={cn(pixel.pixelText, "text-sm text-[#f2efe8]/60")}>
            #{path.warrior.tokenId}
          </p>
          <p
            className={cn(
              "mt-1 text-xs font-semibold uppercase tracking-[0.15em]",
              standing.tone,
            )}
          >
            {standing.label}
          </p>
        </div>
      </div>

      {registration && <p className="mt-4 text-[#ffd27a]">{registration}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          className={pixel.button}
          type="button"
          aria-pressed={favorites.ids.includes(path.warrior.tokenId)}
          onClick={() => favorites.toggle(path.warrior.tokenId)}
        >
          {favorites.ids.includes(path.warrior.tokenId)
            ? "Unfollow"
            : "Follow Warrior"}
        </button>
        <CopyLink
          href={base + "&warrior=" + path.warrior.tokenId}
          label="Copy record link"
        />
      </div>
      <dl className="mt-6 grid grid-cols-3 gap-2 text-center">
        {[
          { label: "Fights won", value: wins },
          { label: "Byes", value: byes },
          { label: "Highest ledge", value: highest },
        ].map((stat) => (
          <div key={stat.label} className={cn(pixel.frame, "bg-[#0d0709] p-3")}>
            <dt
              className={cn(
                pixel.pixelText,
                "text-[10px] uppercase text-[#f2efe8]/60",
              )}
            >
              {stat.label}
            </dt>
            <dd
              className={cn(
                pixel.pixelText,
                "mt-1 text-lg font-bold [text-shadow:2px_2px_0_#000]",
              )}
            >
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>

      {toChampion && (
        <p className="mt-4 text-sm font-semibold text-[#ffd27a]">
          Defeated by the eventual champion
        </p>
      )}
      {last?.result === "imprisoned" && (
        <p className="mt-4 text-sm text-[#d7c4e7]">
          This records the handoff to the shared auction pool. Check the{" "}
          <a className="underline" href="/magic/forgotten-prison">
            Forgotten Prison
          </a>{" "}
          for later releases.
        </p>
      )}
      <Poster
        season={season}
        warrior={path.warrior}
        highest={highest}
        wins={wins}
        outcome={standing.label}
        inscription={
          last?.result === "fell" ? tributeFor(path.warrior) : undefined
        }
      />
      <h3
        className={cn(
          pixel.pixelText,
          "mt-8 text-sm font-bold uppercase text-[#ffd27a]",
        )}
      >
        The climb
      </h3>
      {path.steps.length === 0 ? (
        <p className="mt-3 text-sm text-[#f2efe8]/60">
          {aborted
            ? "The climb was stopped before the draw."
            : "Signed up and stretching. The bracket hasn’t been drawn yet."}
        </p>
      ) : (
        <ol className="mt-3 space-y-3">
          {path.steps.map((step) => (
            <li
              key={step.round}
              className={cn(pixel.frame, "bg-[#0d0709]/90 p-3")}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <span className={cn(pixel.pixelText, "text-sm font-bold")}>
                  {step.name}
                </span>
                <span
                  className={cn(
                    pixel.pixelText,
                    "text-xs font-bold uppercase",
                    stepTone[step.result],
                  )}
                >
                  {stepText[step.result]}
                </span>
              </div>
              {step.opponent ? (
                <button
                  type="button"
                  onClick={() =>
                    step.opponent && onSelect(step.opponent.tokenId)
                  }
                  className="mt-2 flex w-full items-center gap-2 text-left text-sm text-[#f2efe8]/75 hover:text-[#f2efe8]"
                >
                  <span className="text-[#f2efe8]/45">vs</span>
                  <Portrait
                    warrior={step.opponent}
                    fate="waiting"
                    size="size-7"
                  />
                  <span className="truncate underline decoration-[#f2efe8]/20 underline-offset-2">
                    {step.opponent.name}
                  </span>
                </button>
              ) : (
                <p className="mt-2 text-sm text-[#f2efe8]/50">
                  No opponent. Free climb.
                </p>
              )}
              {step.opponent && step.result !== "pending" && (
                <div className="mt-3 flex flex-wrap gap-3 text-sm text-[#ffd27a]">
                  <a
                    className="underline"
                    href={fightLink(base, step.round, step.matchIndex)}
                  >
                    Watch fight
                  </a>
                  <button
                    className="underline"
                    type="button"
                    onClick={() =>
                      step.opponent && favorites.toggle(step.opponent.tokenId)
                    }
                  >
                    {favorites.ids.includes(step.opponent.tokenId)
                      ? "Unfollow opponent"
                      : "Follow opponent"}
                  </button>
                </div>
              )}
              {step.result !== "bye" ? (
                <p
                  className={cn(
                    pixel.pixelText,
                    "mt-2 text-[10px] uppercase text-[#f2efe8]/55",
                  )}
                >
                  Loser&apos;s odds
                  <OddsLabel {...step.odds} />
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
};
