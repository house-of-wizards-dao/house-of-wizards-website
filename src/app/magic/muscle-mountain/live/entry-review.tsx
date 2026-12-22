"use client";

import { useEffect, useRef, useState } from "react";
import { expectedFates, openingDraw } from "@/lib/muscle-mountain/bracket";
import { dateLabel } from "@/lib/muscle-mountain/gate";
import type { LiveEvent } from "@/lib/muscle-mountain/live-types";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { cn } from "@/lib/utils";
import { Portrait, percent } from "../bracket-parts";
import { pixel } from "../pixel";

const tiers = [
  "Final",
  "Semifinals",
  "Quarterfinals",
  "Round of 16",
  "Earlier rounds",
];

type EntryReviewProps = {
  event: LiveEvent;
  warrior: MountainWarrior;
  cancel: () => void;
  confirm: () => void;
};

export const EntryReview = ({
  event,
  warrior,
  cancel,
  confirm,
}: EntryReviewProps) => {
  const ref = useRef<HTMLDialogElement>(null);
  const [agreed, setAgreed] = useState(false);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  const size = Math.max(event.minEntrants, event.entrants.length + 1);
  const { fallen, imprisoned } = expectedFates(size, event.odds);
  return (
    <dialog
      ref={ref}
      onCancel={cancel}
      aria-labelledby="review-entry"
      className={cn(
        pixel.frameHot,
        "m-auto w-[min(32rem,92vw)] max-h-[90dvh] overflow-y-auto bg-[#1c1014] p-5 text-sm leading-relaxed text-[#f2efe8] backdrop:bg-black/80",
      )}
    >
      <div className="flex items-center gap-4">
        <Portrait warrior={warrior} fate="waiting" size="size-20" />
        <div>
          <p className="text-xs uppercase tracking-widest text-[#ffd27a]">
            {event.contract.chainId === 1 ? "Ethereum" : "Local demo"} · #
            {warrior.tokenId}
          </p>
          <h3 id="review-entry" className={cn(pixel.pixelText, "text-xl")}>
            {warrior.name}
          </h3>
          {event.contract.chainId === 1 && (
            <a
              className="underline"
              href={`/characters/${event.contract.warriors}/${warrior.tokenId}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Check this Warrior’s backpack ↗
            </a>
          )}
        </div>
      </div>
      <p className="mt-4">
        Entering transfers this Warrior to the tournament contract.{" "}
        {event.signupEnd
          ? `The trail is sealed, so this entry is final: you can’t withdraw. The gate closes ${dateLabel(event.signupEnd)}.`
          : event.entrants.length + 1 >= event.minEntrants
            ? `Your Warrior would be number ${event.entrants.length + 1}, which seals the trail. This entry is final for you and locks in everyone already entered.`
            : `You can withdraw only until ${event.minEntrants} Warriors have entered. That can happen at any moment, and then every entry is final.`}
      </p>
      <p className="my-3 font-semibold text-[#ff927d]">
        Once the trail is sealed, there’s no turning back. A loss can
        permanently burn this Warrior or send them to the Forgotten Prison,
        where someone else can win them at auction.
      </p>
      <table className="w-full text-right tabular-nums">
        <caption className="mb-1 text-left font-bold">
          Each fight is 50/50. Only the loser rolls for their fate.
        </caption>
        <thead className="text-[#ffd27a]">
          <tr>
            <th className="text-left">If defeated</th>
            <th>Burn</th>
            <th>Prison</th>
            <th>Free</th>
          </tr>
        </thead>
        <tbody>
          {tiers
            .map((label, i) => {
              const burn = event.odds.death[i],
                jail = event.odds.prison[i];
              return (
                <tr key={label} className="border-t border-white/10">
                  <th scope="row" className="text-left font-normal">
                    {label}
                  </th>
                  <td>{percent(burn)}</td>
                  <td>{percent(jail)}</td>
                  <td>{percent(10000 - burn - jail)}</td>
                </tr>
              );
            })
            .reverse()}
        </tbody>
      </table>
      <p className="mt-3">
        If {size.toLocaleString("en-US")} Warriors enter, each has a{" "}
        <strong>{(((fallen + imprisoned) * 100) / size).toFixed(2)}%</strong>{" "}
        chance of a burn or a Prison roll over the whole climb. This estimate
        can change until the gate closes.
      </p>
      <p className="mt-2 text-[#ffd27a]">
        Opening Bloodbath · {openingDraw(size)}
      </p>
      <p className="mt-2">
        If your Warrior wins the crown, walks free, or is refused by the Prison,
        return here with this wallet to claim them. Network fees apply to each
        transaction.
      </p>
      <label className="my-4 flex items-center gap-3 font-bold">
        <input
          className="size-5 accent-[#ff5a3c]"
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
        />{" "}
        I accept the risk of losing Warrior #{warrior.tokenId}.
      </label>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={pixel.button} onClick={cancel}>
          Cancel
        </button>
        <button
          type="button"
          className={cn(pixel.buttonOn, "disabled:opacity-40")}
          disabled={!agreed}
          onClick={confirm}
        >
          Confirm entry in wallet
        </button>
      </div>
    </dialog>
  );
};
