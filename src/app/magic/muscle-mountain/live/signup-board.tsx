"use client";

import { useMemo, useRef, useState } from "react";
import type { LiveEntrant } from "@/lib/muscle-mountain/live-types";
import { cn } from "@/lib/utils";
import { Portrait } from "../bracket-parts";
import { pixel } from "../pixel";
import { metalChrome } from "../styles";

const PAGE = 48;
const ROW_PORTRAITS = 6;

type BoardView =
  { kind: "newest" } | { kind: "wallets" } | { kind: "wallet"; owner: string };

type Wallet = { owner: string; warriors: LiveEntrant[] };

// The pixel font draws 5 like S and 7 like 1, so addresses use a plain one.
const ADDRESS = "font-[ui-monospace,monospace] tracking-normal";

const shortOwner = (owner: string) => `${owner.slice(0, 6)}…${owner.slice(-4)}`;

const counted = (count: number, noun: string) =>
  `${count.toLocaleString("en-US")} ${noun}${count === 1 ? "" : "s"}`;

// Most Warriors first; ties keep the wallet with the newest entry on top.
const byWallet = (newest: readonly LiveEntrant[]): Wallet[] => {
  const wallets = new Map<string, LiveEntrant[]>();
  for (const w of newest) {
    const held = wallets.get(w.owner);
    if (held) held.push(w);
    else wallets.set(w.owner, [w]);
  }
  return [...wallets]
    .map(([owner, warriors]) => ({ owner, warriors }))
    .sort((a, b) => b.warriors.length - a.warriors.length);
};

// Everyone signed up so far and the wallet each came from. The bracket takes
// over from this board once it is drawn.
export const SignupBoard = ({
  entrants,
  onSelect,
}: {
  entrants: readonly LiveEntrant[];
  onSelect: (tokenId: string) => void;
}) => {
  const [picked, setPicked] = useState<BoardView>({ kind: "newest" });
  const [shown, setShown] = useState(PAGE);
  const heading = useRef<HTMLHeadingElement>(null);
  const newest = useMemo(() => [...entrants].reverse(), [entrants]);
  const wallets = useMemo(() => byWallet(newest), [newest]);
  const sizes = useMemo(
    () => new Map(wallets.map((w) => [w.owner, w.warriors.length])),
    [wallets],
  );
  if (entrants.length === 0) return null;

  // A wallet can withdraw its last Warrior while someone is looking at it.
  const view: BoardView =
    picked.kind === "wallet" && !sizes.has(picked.owner)
      ? { kind: "wallets" }
      : picked;
  const show = (next: BoardView) => {
    setPicked(next);
    setShown(PAGE);
  };
  // The clicked wallet button goes away, so keep the reader's place.
  const openWallet = (owner: string) => {
    show({ kind: "wallet", owner });
    heading.current?.focus();
  };
  const warriors =
    view.kind === "wallet"
      ? newest.filter((w) => w.owner === view.owner)
      : newest;
  const total = view.kind === "wallets" ? wallets.length : warriors.length;

  return (
    <section aria-labelledby="signup-board" className="mt-16">
      <h2
        ref={heading}
        id="signup-board"
        tabIndex={-1}
        className={`${metalChrome} scroll-mt-24 text-4xl tracking-wide focus:outline-none`}
      >
        Who’s on the mountain
      </h2>
      <p className={cn(pixel.pixelText, "mt-2 text-sm text-[#f2efe8]/75")}>
        {counted(entrants.length, "Warrior")} from{" "}
        {counted(wallets.length, "wallet")}
      </p>
      <div
        role="group"
        aria-label="Sort the board"
        className="mt-4 flex flex-wrap gap-1"
      >
        <button
          type="button"
          aria-pressed={view.kind === "newest"}
          onClick={() => show({ kind: "newest" })}
          className={view.kind === "newest" ? pixel.buttonOn : pixel.button}
        >
          Newest
        </button>
        <button
          type="button"
          aria-pressed={view.kind === "wallets"}
          onClick={() => show({ kind: "wallets" })}
          className={view.kind === "wallets" ? pixel.buttonOn : pixel.button}
        >
          By wallet
        </button>
      </div>

      {view.kind === "wallet" ? (
        <p
          role="status"
          className={cn(
            pixel.pixelText,
            "mt-4 break-all text-sm text-[#ffd27a]",
          )}
        >
          {counted(warriors.length, "Warrior")} from{" "}
          <span className={ADDRESS}>{view.owner}</span>
        </p>
      ) : null}

      {view.kind === "wallets" ? (
        <ol className="mt-4 grid gap-3">
          {wallets.slice(0, shown).map((wallet) => (
            <li key={wallet.owner}>
              <button
                type="button"
                title={wallet.owner}
                onClick={() => openWallet(wallet.owner)}
                className={cn(
                  pixel.pixelText,
                  "flex w-full flex-wrap items-center gap-x-4 gap-y-2 border-b border-[#ffd27a]/15 p-2 text-left hover:bg-[#ff5a3c]/10",
                )}
              >
                <span className={cn(ADDRESS, "w-32 text-sm")}>
                  {shortOwner(wallet.owner)}
                </span>
                <span className="w-28 text-sm text-[#ffd27a]">
                  {counted(wallet.warriors.length, "Warrior")}
                </span>
                <span aria-hidden className="flex items-center gap-1">
                  {wallet.warriors.slice(0, ROW_PORTRAITS).map((w) => (
                    <Portrait
                      key={w.tokenId}
                      warrior={w}
                      fate="waiting"
                      size="size-12 sm:size-20"
                    />
                  ))}
                  {wallet.warriors.length > ROW_PORTRAITS ? (
                    <span className="ml-1 text-xs text-[#f2efe8]/65">
                      +{wallet.warriors.length - ROW_PORTRAITS}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-3">
          {warriors.slice(0, shown).map((w) => {
            const size = sizes.get(w.owner) ?? 1;
            return (
              <li
                key={w.tokenId}
                className={cn(
                  pixel.pixelText,
                  "relative flex min-w-0 items-center gap-3 p-1 hover:bg-[#ff5a3c]/10",
                )}
              >
                <span aria-hidden className="flex shrink-0">
                  <Portrait warrior={w} fate="waiting" size="size-28" />
                </span>
                <span className="min-w-0">
                  {/* The name's button stretches over the whole tile. */}
                  <button
                    type="button"
                    onClick={() => onSelect(w.tokenId)}
                    className="block w-full text-left after:absolute after:inset-0"
                  >
                    <span className="line-clamp-2 text-sm">{w.name}</span>
                    <span className="block text-xs text-[#ffb580]">
                      #{w.tokenId}
                    </span>
                  </button>
                  {view.kind === "newest" ? (
                    <button
                      type="button"
                      title={w.owner}
                      onClick={() => openWallet(w.owner)}
                      className="relative z-10 mt-1 py-1 text-left text-xs text-[#f2efe8]/65 hover:text-[#ffd27a]"
                    >
                      <span className={cn(ADDRESS, "block underline")}>
                        {shortOwner(w.owner)}
                      </span>
                      {size > 1 ? (
                        <span className="block">
                          {counted(size, "Warrior")}
                        </span>
                      ) : null}
                    </button>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {total > shown ? (
        <button
          type="button"
          onClick={() => setShown((n) => n + PAGE)}
          className={cn(pixel.button, "mt-4")}
        >
          Show more ({(total - shown).toLocaleString("en-US")} left)
        </button>
      ) : null}
    </section>
  );
};
