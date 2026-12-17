"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import type { WarriorPath } from "@/lib/muscle-mountain/live-bracket";
import { cn } from "@/lib/utils";
import { OddsLabel, Portrait, type Fate } from "../bracket-parts";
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
      label: "Waiting for the draw",
      fate: "waiting",
      tone: "text-[#f2efe8]/70",
    };
  switch (last.result) {
    case "fell":
      return { label: "Burned", fate: "fallen", tone: "text-[#ff5a3c]" };
    case "imprisoned":
      return {
        label: "In the Forgotten Prison",
        fate: "jailed",
        tone: "text-[#b9a7c9]",
      };
    case "freed":
      return { label: "Walked away", fate: "out", tone: "text-[#f2efe8]/60" };
    case "pending":
      return {
        label: "Fighting now",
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
  totalRounds,
  onClose,
  onSelect,
}: {
  path: WarriorPath;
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

  const standing = standingOf(path, totalRounds);
  const wins = path.steps.filter((step) => step.result === "won").length;
  const byes = path.steps.filter((step) => step.result === "bye").length;
  const highest = path.steps.at(-1)?.name ?? "Base camp";

  return (
    <aside
      aria-label={`${path.warrior.name}'s climb`}
      className="fixed inset-y-0 right-0 z-50 flex w-full flex-col overflow-y-auto bg-[#120a0d] p-6 shadow-2xl ring-1 ring-[#ff5a3c]/30 sm:w-[26rem]"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="self-end p-2 text-[#f2efe8]/70 hover:text-[#f2efe8]"
      >
        <X aria-hidden className="size-5" />
      </button>
      <div className="flex items-center gap-4">
        <Portrait warrior={path.warrior} fate={standing.fate} size="size-24" />
        <div>
          <h2 className={`${metalChrome} text-2xl leading-tight`}>
            {path.warrior.name}
          </h2>
          <p className="text-sm text-[#f2efe8]/50">#{path.warrior.tokenId}</p>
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

      <dl className="mt-6 grid grid-cols-3 gap-px bg-[#f2efe8]/10 text-center">
        {[
          { label: "Fights won", value: wins },
          { label: "Byes", value: byes },
          { label: "Highest ledge", value: highest },
        ].map((stat) => (
          <div key={stat.label} className="bg-[#1c1014] p-3">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#f2efe8]/50">
              {stat.label}
            </dt>
            <dd className="mt-1 text-lg font-extrabold font-stretch-condensed">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>

      <h3 className="mt-8 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2efe8]/60">
        The climb
      </h3>
      {path.steps.length === 0 ? (
        <p className="mt-3 text-sm text-[#f2efe8]/60">
          Signed up and stretching. The bracket hasn&apos;t been drawn yet.
        </p>
      ) : (
        <ol className="mt-3 space-y-3">
          {path.steps.map((step) => (
            <li
              key={step.round}
              className="bg-[#1c1014] p-3 ring-1 ring-[#f2efe8]/10"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-semibold">{step.name}</span>
                <span
                  className={cn(
                    "text-xs font-semibold uppercase",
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
              {step.result !== "bye" ? (
                <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#f2efe8]/45">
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
