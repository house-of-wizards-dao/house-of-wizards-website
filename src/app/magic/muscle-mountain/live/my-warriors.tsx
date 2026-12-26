"use client";
import {
  replayScope,
  readWatched,
  markWatched,
  startReplay,
} from "./replay-progress";
import { fightLink, seasonLink } from "./share";
import { signupOpen, withdrawalOpen } from "@/lib/muscle-mountain/gate";

import { useEffect, useMemo, useState } from "react";
import { MOUNTAIN_EVENT_NAME } from "@/lib/muscle-mountain/event-name";
import { ALL_CLAIMS, type WarriorAction } from "@/lib/muscle-mountain/actions";
import type { SeasonBracket } from "@/lib/muscle-mountain/bracket";
import type { LiveEntrant, LiveEvent } from "@/lib/muscle-mountain/live-types";
import {
  results,
  standing,
  type Result,
  type Standing,
} from "@/lib/muscle-mountain/standing";
import type {
  MountainWarrior,
  WalletWarrior,
} from "@/lib/muscle-mountain/warriors";
import { cn } from "@/lib/utils";
import { OddsLabel, Portrait, type Fate } from "../bracket-parts";
import { pixel } from "../pixel";
import { metalChrome } from "../styles";
import { EntryReview } from "./entry-review";
import { EntryShare } from "./entry-share";
import { CLAIM_BATCH, isClaimable } from "./claims";
import { clock } from "./clock";
import type { FightCue } from "./fight-night";

export type WatchFight = (cue: Omit<FightCue, "id">) => void;

type Mine = { entrant: LiveEntrant; standing: Standing; results: Result[] };

// A transaction in flight, or the last one that failed, for one Warrior or
// for ALL_CLAIMS.
export type ActionState =
  | { kind: "idle" }
  | { kind: "busy"; tokenId: string; label: string }
  | { kind: "failed"; tokenId: string; message: string };

// What the connected wallet can do from this panel. Absent when the page can
// only read, as in tests or before the wallet stack loads.
export type Actions = {
  state: ActionState;
  run: (action: WarriorAction, onConfirmed?: () => void) => void;
  // The connected wallet's holdings and delegated Warriors, loaded independently.
  holdings: WalletWarrior[] | null;
  holdingsFailed: boolean;
  // Whether this wallet can claim several Warriors with one approval, or could
  // after agreeing to become a smart account.
  batch?: "supported" | "ready";
  checkingDelegates?: boolean;
  refresh?: () => void;
  lookup?: (id: string) => void;
  tokenId?: string;
};

// The one thing this wallet can do next with an entrant, if anything.
const nextAction = (
  event: LiveEvent,
  { entrant, standing: s }: Mine,
  chainNow: number,
): { action: WarriorAction; label: string } | null => {
  if (s.kind === "entered" && withdrawalOpen(event, chainNow))
    return {
      action: { kind: "withdraw", tokenId: entrant.tokenId },
      label: "Withdraw",
    };
  return isClaimable(event, entrant)
    ? {
        action: {
          kind: "claim",
          tokenId: entrant.tokenId,
          seasonId: event.seasonId,
        },
        label: "Claim back",
      }
    : null;
};

// Progress or failure of the last transaction for one Warrior.
const ActionStatus = ({
  tokenId,
  state,
}: {
  tokenId: string;
  state: ActionState;
}) => {
  const mineBusy = state.kind === "busy" && state.tokenId === tokenId;
  return (
    <>
      {mineBusy ? (
        <p role="status" className="mt-2 text-xs text-[#ffd27a]">
          {state.label}…
        </p>
      ) : null}
      {state.kind === "failed" && state.tokenId === tokenId ? (
        <p role="alert" className="mt-2 text-xs text-[#ff5a3c]">
          {state.message}
        </p>
      ) : null}
    </>
  );
};

// A button that sends one transaction, with its progress and any failure
// shown beside it.
const ActionButton = ({
  tokenId,
  label,
  action,
  actions,
}: {
  tokenId: string;
  label: string;
  action: WarriorAction;
  actions: Actions;
}) => {
  const { state } = actions;
  return (
    <div className="mt-3">
      <button
        type="button"
        className={cn(pixel.button, "disabled:opacity-60")}
        disabled={state.kind === "busy"}
        onClick={() => actions.run(action)}
      >
        {label}
      </button>
      <ActionStatus tokenId={tokenId} state={state} />
    </div>
  );
};

// One approval for up to CLAIM_BATCH Warriors. It covers only results the owner
// has already seen, and either every Warrior in it comes home or none do.
const ClaimAll = ({
  tokenIds,
  updating,
  seasonId,
  batch,
  actions,
  onHome,
}: {
  tokenIds: string[];
  updating: number;
  seasonId: number;
  batch: NonNullable<Actions["batch"]>;
  actions: Actions;
  onHome: (tokenIds: string[]) => void;
}) => {
  const next = tokenIds.slice(0, CLAIM_BATCH);
  return (
    <div className="mt-4 empty:hidden">
      {tokenIds.length > 1 && (
        <>
          <button
            type="button"
            className={cn(pixel.buttonOn, "disabled:opacity-60")}
            disabled={actions.state.kind === "busy"}
            onClick={() =>
              actions.run({ kind: "claimAll", tokenIds: next, seasonId }, () =>
                onHome(next),
              )
            }
          >
            {next.length === tokenIds.length
              ? `Claim all ${next.length}`
              : `Claim ${next.length} of ${tokenIds.length}`}
          </button>
          <p className="mt-2 text-xs text-[#f2efe8]/75">
            One approval in your wallet. Network fees apply.
            {batch === "ready" &&
              " Your wallet may first ask to turn your account into a smart account. If you’d rather not, claim one at a time below."}
          </p>
        </>
      )}
      <ActionStatus tokenId={ALL_CLAIMS} state={actions.state} />
      {updating > 0 && (
        <p role="status" className="mt-2 text-xs text-[#ffd27a]">
          {updating} {updating === 1 ? "Warrior is" : "Warriors are"} home.
          Updating the roster…
        </p>
      )}
    </div>
  );
};

const ORDER: Record<Standing["kind"], number> = {
  champion: 0,
  drawn: 1,
  through: 2,
  entered: 3,
  refunded: 4,
  out: 5,
};

const portraitFate = (s: Standing): Fate => {
  switch (s.kind) {
    case "out":
      return s.fate === "fell"
        ? "fallen"
        : s.fate === "imprisoned"
          ? "jailed"
          : "out";
    case "entered":
    case "refunded":
      return "waiting";
    case "drawn":
    case "through":
    case "champion":
      return "climbing";
  }
};

const lostLine = (
  fate: Exclude<Result["outcome"], "won">,
  roundName: string,
  by: string,
) => {
  switch (fate) {
    case "fell":
      return `Burned in the ${roundName} after losing to ${by}.`;
    case "imprisoned":
      return `Dragged to the Forgotten Prison after losing to ${by} in the ${roundName}.`;
    case "freed":
      return `Lost to ${by} in the ${roundName} and walked away.`;
  }
};

const StandingText = ({
  entrant,
  standing: s,
  chainNow,
}: {
  entrant: LiveEntrant;
  standing: Standing;
  chainNow: number;
}) => {
  switch (s.kind) {
    case "entered":
      return <p>Signed up. Waiting for the bracket to be drawn.</p>;
    case "drawn":
      return (
        <>
          <p>
            <span className="text-[#f2efe8]">{s.roundName}</span> vs{" "}
            <span className="text-[#f2efe8]">{s.opponent.name}</span>
          </p>
          <p className="mt-1 text-[#ffd27a]">
            {s.startsAt === null
              ? "Fighting right now."
              : s.startsAt > chainNow
                ? `Fights in ${clock(s.startsAt - chainNow)}.`
                : "Waiting for the oracle to flip the coin."}
          </p>
          <p className={cn(pixel.pixelText, "mt-1 text-[11px] uppercase")}>
            If they lose:
            <OddsLabel {...s.odds} />
          </p>
        </>
      );
    case "through":
      return (
        <p>
          {s.bye
            ? "You drew a bye. Your Warrior fights on opening night in the "
            : "Through to the "}
          {s.nextRoundName}. The opponent is still being decided.
        </p>
      );
    case "champion":
      return (
        <p className="text-[#ffd27a]">
          King of Muscle Mountain. Bragging rights for eternity.
        </p>
      );
    case "out":
      return (
        <p
          className={cn(
            s.fate === "fell" && "text-[#ff5a3c]",
            s.fate === "imprisoned" && "text-[#b9a7c9]",
          )}
        >
          {lostLine(s.fate, s.roundName, s.by?.name ?? "another Warrior")}
          {s.fate === "freed"
            ? entrant.status === "returned"
              ? " Back home."
              : " Ready to claim."
            : null}
        </p>
      );
    case "refunded":
      return (
        <p>{s.claimed ? "Back home." : "The climb stopped. Ready to claim."}</p>
      );
  }
};

const recapLine = (name: string, result: Result) =>
  result.outcome === "won"
    ? `${name} beat ${result.opponent.name} in the ${result.roundName}.`
    : `${name}: ${lostLine(result.outcome, result.roundName, result.opponent.name)}`;

type Bout = {
  warrior: LiveEntrant;
  result: Result;
  href: string;
  both: boolean;
};

const WalletRoster = ({
  mine,
  event,
  owner,
  actions,
  chainNow,
  onSelect,
  onWatch,
}: {
  mine: Mine[];
  event: LiveEvent;
  owner: string;
  actions?: Actions;
  chainNow: number;
  onSelect: (id: string) => void;
  onWatch: WatchFight;
}) => {
  const scope = replayScope(event);
  const storageKey = scope + ":" + owner;
  const [seen, setSeen] = useState(() => readWatched(storageKey));
  const [recap, setRecap] = useState<Bout[]>([]);
  useEffect(() => {
    const sync = () => setSeen(readWatched(storageKey));
    window.addEventListener("pageshow", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("storage", sync);
    };
  }, [storageKey]);

  const base = seasonLink(event.seasonId);
  const fresh = new Map<string, Bout>();
  const visible: Mine[] = [];
  const later = new Set<string>();
  for (const m of mine) {
    let hidden = false;
    for (const result of m.results) {
      const href = fightLink(base, result.round, result.matchIndex);
      if (seen.has(href)) continue;
      // The same bout can belong to two of this wallet's Warriors.
      const existing = fresh.get(href);
      if (existing) existing.both = true;
      else fresh.set(href, { warrior: m.entrant, result, href, both: false });
      if (hidden) later.add(href);
      hidden = true;
    }
    if (!hidden) visible.push(m);
  }
  const ordered = [...fresh.values()].sort(
    (a, b) =>
      a.result.round - b.result.round ||
      a.result.matchIndex - b.result.matchIndex,
  );
  const reveal = () => {
    setSeen(markWatched(storageKey, [...seen, ...fresh.keys()]));
    setRecap(ordered);
  };
  // Claimed together a moment ago, though the roster may not show it yet.
  const [home, setHome] = useState<ReadonlySet<string>>(new Set());
  const claimable = (m: Mine) =>
    isClaimable(event, m.entrant) && !home.has(m.entrant.tokenId);
  visible.sort(
    (a, b) =>
      Number(claimable(b)) - Number(claimable(a)) ||
      ORDER[a.standing.kind] - ORDER[b.standing.kind],
  );
  const ready = visible.filter(claimable).map((m) => m.entrant.tokenId);
  const claims = ready.length;
  const updating = visible.filter(
    (m) => isClaimable(event, m.entrant) && home.has(m.entrant.tokenId),
  ).length;
  const summary = [
    [
      "Climbing",
      visible.filter(
        (m) => m.entrant.status === "entered" && event.status !== "aborted",
      ).length,
    ],
    ["Claimable", claims],
    ["Fallen", visible.filter((m) => m.entrant.status === "fallen").length],
    [
      "Imprisoned",
      visible.filter((m) => m.entrant.status === "imprisoned").length,
    ],
  ] as const;

  return (
    <>
      {mine.length > 1 && !fresh.size && event.status !== "signup" && (
        <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {summary.map(([label, count]) => (
            <div
              key={label}
              className={cn(pixel.frame, pixel.stone, "p-2 text-center")}
            >
              <dt className="text-xs uppercase">{label}</dt>
              <dd className={cn(pixel.pixelText, "text-2xl text-[#ffd27a]")}>
                {count}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {claims > 0 && actions && (
        <a
          className="mt-4 inline-block text-[#ffd27a] underline"
          href="#wallet-roster"
        >
          Jump to claims ({claims})
        </a>
      )}
      {actions?.batch && (
        <ClaimAll
          tokenIds={ready}
          updating={updating}
          seasonId={event.seasonId}
          batch={actions.batch}
          actions={actions}
          onHome={(ids) => setHome((last) => new Set([...last, ...ids]))}
        />
      )}
      {fresh.size > 0 ? (
        <div className={cn(pixel.frameGold, pixel.stone, "mt-5 p-4")}>
          <p className={cn(pixel.pixelText, "text-[#ffd27a]")}>
            While you were away
          </p>
          <p className="mt-2 text-sm">
            Watch first or reveal the results for your Warriors.
          </p>
          <button
            type="button"
            className={cn(pixel.button, "mt-3")}
            onClick={reveal}
          >
            Show results and claims
          </button>
          <ul className="my-3 space-y-2">
            {ordered
              .filter((b) => !later.has(b.href))
              .map(({ warrior, result, href, both }) => (
                <li key={href}>
                  <a
                    className="underline"
                    href={href}
                    onClick={() => startReplay(scope, owner, href)}
                  >
                    Watch {warrior.name}
                    {both ? " vs " + result.opponent.name : ""} ·{" "}
                    {result.roundName}
                  </a>
                </li>
              ))}
          </ul>
        </div>
      ) : (
        recap.length > 0 && (
          <div
            role="status"
            className={cn(pixel.frameGold, pixel.stone, "mt-5 p-4")}
          >
            <p
              className={cn(
                pixel.pixelText,
                "text-sm uppercase text-[#ffd27a]",
              )}
            >
              While you were away
            </p>
            <button
              type="button"
              className={cn(pixel.button, "mt-3")}
              onClick={() => setRecap([])}
            >
              Got it
            </button>
            <ul className="mt-2 max-h-56 space-y-2 overflow-y-auto text-sm text-[#f2efe8]/85">
              {recap.map(({ warrior, result, href }) => (
                <li
                  key={href}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1"
                >
                  <span>{recapLine(warrior.name, result)}</span>
                  <button
                    type="button"
                    className={pixel.button}
                    onClick={() =>
                      onWatch({
                        round: result.round,
                        matchIndex: result.matchIndex,
                      })
                    }
                  >
                    Watch
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )
      )}
      {visible.length > 0 && (
        <ul
          id="wallet-roster"
          className="mt-5 grid scroll-mt-24 gap-3 md:grid-cols-2"
        >
          {visible.map((m) => (
            <WarriorRow
              key={m.entrant.tokenId}
              mine={m}
              event={event}
              chainNow={chainNow}
              actions={home.has(m.entrant.tokenId) ? undefined : actions}
              onWatch={onWatch}
              onSelect={onSelect}
            />
          ))}
        </ul>
      )}
    </>
  );
};
const WarriorRow = ({
  mine,
  event,
  chainNow,
  actions,
  onWatch,
  onSelect,
}: {
  mine: Mine;
  event: LiveEvent;
  chainNow: number;
  actions: Actions | undefined;
  onWatch: WatchFight;
  onSelect: (tokenId: string) => void;
}) => {
  const { entrant, standing: s, results: done } = mine;
  // A successful withdrawal can precede the next uncached roster by a few
  // seconds. Keep sharing and the Withdraw button off until this row unmounts.
  const [withdrawn, setWithdrawn] = useState(false);
  if (withdrawn) {
    return (
      <li className={cn(pixel.frame, pixel.stone, "p-4 text-sm")}>
        <p role="status">{entrant.name} has withdrawn. Updating the roster…</p>
      </li>
    );
  }
  const last = done.at(-1);
  const next = actions ? nextAction(event, mine, chainNow) : null;
  const confirmedEntry =
    event.source === "mainnet" &&
    event.contract.chainId === 1 &&
    (event.status === "signup" || event.status === "seeding") &&
    entrant.status === "entered" &&
    !(
      actions?.state.kind === "busy" &&
      actions.state.tokenId === entrant.tokenId
    );
  return (
    <li
      className={cn(
        s.kind === "champion" ? pixel.frameGold : pixel.frame,
        pixel.stone,
        "flex gap-4 p-4",
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(entrant.tokenId)}
        aria-label={`Open ${entrant.name}`}
        className="self-start"
      >
        <Portrait warrior={entrant} fate={portraitFate(s)} size="size-20" />
      </button>
      <div className="min-w-0 flex-1 text-sm text-[#f2efe8]/70">
        <p className={cn(pixel.pixelText, "text-base text-[#f2efe8]")}>
          {entrant.name}{" "}
          <span className="text-[#ffd27a]">#{entrant.tokenId}</span>
        </p>
        {confirmedEntry ? (
          <p className="mt-1 text-pretty">
            <strong className="text-[#ffd27a]">You’re in!</strong> Officially
            entered in {MOUNTAIN_EVENT_NAME}. Waiting for the draw.
          </p>
        ) : (
          <div className="mt-1">
            <StandingText entrant={entrant} standing={s} chainNow={chainNow} />
          </div>
        )}
        {s.kind === "out" && s.fate === "fell" && (
          <button
            type="button"
            className="mt-2 block text-[#ffd27a] underline"
            onClick={() => onSelect(entrant.tokenId)}
          >
            View tribute
          </button>
        )}
        {last ? (
          <button
            type="button"
            className={cn(pixel.button, "mt-3")}
            onClick={() =>
              onWatch({ round: last.round, matchIndex: last.matchIndex })
            }
          >
            Watch {last.outcome === "won" ? "the last win" : "the last fight"}
          </button>
        ) : null}
        <div className="flex flex-wrap items-start gap-x-3">
          {confirmedEntry && (
            <EntryShare
              warrior={entrant}
              signupOpen={signupOpen(event, chainNow)}
            />
          )}
          {next && actions ? (
            <ActionButton
              tokenId={entrant.tokenId}
              label={next.label}
              action={next.action}
              actions={
                next.action.kind === "withdraw"
                  ? {
                      ...actions,
                      run: (action) =>
                        actions.run(action, () => setWithdrawn(true)),
                    }
                  : actions
              }
            />
          ) : actions ? (
            // The trail can seal while a withdrawal is on its way, which takes
            // the button away; its outcome must still show.
            <ActionStatus tokenId={entrant.tokenId} state={actions.state} />
          ) : null}
        </div>
      </div>
    </li>
  );
};

const shortAddress = (address: string) =>
  `${address.slice(0, 6)}…${address.slice(-4)}`;

// Entering, or approving an entry: always about a single Warrior.
type EntryAction = Exclude<WarriorAction, { kind: "claimAll" }>;

const entryAction = (
  warrior: WalletWarrior,
  seasonId: number,
): EntryAction | null => {
  const { tokenId, entry } = warrior;
  if (entry?.kind === "operator")
    return { kind: "enter", tokenId, holder: entry.holder };
  if (entry?.kind === "delegate")
    return entry.approved
      ? { kind: "enterFor", tokenId, holder: entry.holder, seasonId }
      : null;
  return { kind: "enter", tokenId };
};

// Show automatic results first. ID lookup is available if an index is behind.
const EnterPanel = ({
  event,
  chainNow,
  actions,
}: {
  event: LiveEvent;
  chainNow: number;
  actions: Actions;
}) => {
  const [review, setReview] = useState<EntryAction | null>(null);
  // An entry made for someone else never joins this wallet's roster below.
  const [enteredFor, setEnteredFor] = useState<{
    name: string;
    holder: string;
  } | null>(null);
  const entered = new Set(event.entrants.map((entrant) => entrant.tokenId));
  const ready = actions.holdings?.filter(
    (warrior) => !entered.has(warrior.tokenId),
  );
  const chosen = ready?.find((w) => w.tokenId === review?.tokenId);
  return (
    <div className={cn(pixel.frameHot, pixel.stone, "mt-5 p-4")}>
      <p className={cn(pixel.pixelText, "text-sm uppercase text-[#ffd27a]")}>
        Send a Warrior up
      </p>
      <p className="mt-1 text-sm text-[#f2efe8]/60">
        No entry fee. Network fees apply.{" "}
        {withdrawalOpen(event, chainNow)
          ? `Owners can withdraw until ${event.minEntrants} Warriors have entered. Then every entry is final.`
          : "The trail is sealed, so every entry is final."}
        <strong className="block text-[#ff927d]">
          A loss can permanently burn your Warrior or send them to the Forgotten
          Prison.
        </strong>
      </p>
      {chosen && review && actions.state.kind !== "busy" && (
        <EntryReview
          key={event.seasonId + ":" + chosen.tokenId}
          event={event}
          warrior={chosen}
          approving={review.kind === "approveEntry"}
          cancel={() => setReview(null)}
          confirm={() => {
            setReview(null);
            setEnteredFor(null);
            const { name, entry } = chosen;
            if (
              review.kind === "approveEntry" ||
              !entry ||
              entry.kind === "holder"
            )
              actions.run(review);
            else
              actions.run(review, () =>
                setEnteredFor({ name, holder: entry.holder }),
              );
          }}
        />
      )}
      {enteredFor && (
        <p role="status" className="mt-3 text-sm text-[#ffd27a]">
          {enteredFor.name} is entered for {shortAddress(enteredFor.holder)}.
          Only that owner can withdraw or claim them.
        </p>
      )}
      {!ready ? (
        <p className="mt-3 text-sm text-[#f2efe8]/60">
          Checking your Warriors…
        </p>
      ) : ready.length === 0 ? (
        !actions.holdingsFailed && (
          <p className="mt-3 text-sm text-[#f2efe8]/60">
            {actions.tokenId
              ? "This wallet can’t enter that Warrior."
              : "No Warriors available to enter with this wallet."}
          </p>
        )
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ready.map((warrior) => {
            const { tokenId, entry } = warrior;
            const action = entryAction(warrior, event.seasonId);
            const busy = actions.state.kind === "busy";
            return (
              <li
                key={warrior.tokenId}
                aria-label={warrior.name}
                className={cn(pixel.frame, "flex gap-3 bg-[#120a0d]/60 p-3")}
              >
                <Portrait warrior={warrior} fate="waiting" size="size-16" />
                <div className="min-w-0">
                  <p
                    className={cn(
                      pixel.pixelText,
                      "truncate text-sm text-[#f2efe8]",
                    )}
                  >
                    {warrior.name}{" "}
                    <span className="text-[#f2efe8]/40">
                      #{warrior.tokenId}
                    </span>
                  </p>
                  {entry && entry.kind !== "holder" && (
                    <p
                      className="mt-1 text-xs text-[#ffd27a]"
                      title={entry.holder}
                    >
                      {entry.kind === "operator"
                        ? "Approved operator"
                        : "Delegate.xyz"}{" "}
                      · Owner {shortAddress(entry.holder)}
                    </p>
                  )}
                  {action ? (
                    <button
                      type="button"
                      className={cn(pixel.button, "mt-3 disabled:opacity-60")}
                      disabled={busy}
                      onClick={() => setReview(action)}
                    >
                      {entry && entry.kind !== "holder"
                        ? "Enter for owner"
                        : "Enter"}
                    </button>
                  ) : (
                    <p className="mt-2 text-xs">
                      The owner must approve this Warrior for the tournament
                      before you can enter it.
                    </p>
                  )}
                  {entry?.kind === "holder" && (
                    <details className="mt-2 text-xs text-[#f2efe8]/80">
                      <summary className="cursor-pointer">
                        {entry.approval === "none"
                          ? "Use Delegate.xyz"
                          : "Delegate entry approved"}
                      </summary>
                      {entry.approval === "collection" ? (
                        <p className="mt-1">
                          Your wallet has approved the tournament for all
                          Warriors. Manage collection approval in your wallet.
                        </p>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          className="mt-2 text-[#ffd27a] underline disabled:opacity-60"
                          onClick={() =>
                            entry.approval === "token"
                              ? actions.run({ kind: "revokeEntry", tokenId })
                              : setReview({ kind: "approveEntry", tokenId })
                          }
                        >
                          {entry.approval === "token"
                            ? "Revoke tournament approval"
                            : "Review approval for this Warrior"}
                        </button>
                      )}
                    </details>
                  )}
                  <ActionStatus tokenId={tokenId} state={actions.state} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {ready && actions.checkingDelegates && (
        <p className="mt-2 text-xs">Checking delegated Warriors…</p>
      )}
      {actions.holdingsFailed && (
        <p role="alert" className="mt-3 text-sm text-[#ffd27a]">
          Some Warriors or approvals couldn’t be checked. Refresh or look up a
          missing ID.
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-baseline gap-4 text-xs text-[#f2efe8]/75">
        {actions.refresh && (
          <button
            type="button"
            className="underline"
            onClick={actions.refresh}
            disabled={actions.state.kind === "busy"}
          >
            Refresh Warriors
          </button>
        )}
        {actions.tokenId && (
          <button
            type="button"
            className="underline"
            onClick={() => actions.lookup?.("")}
          >
            Show all
          </button>
        )}
        {actions.lookup && (
          <details>
            <summary className="cursor-pointer">Missing a Warrior?</summary>
            <form
              className="mt-2 flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const id = new FormData(e.currentTarget).get("warrior");
                if (typeof id === "string")
                  actions.lookup?.(String(Number(id)));
              }}
            >
              <input
                className="w-28 max-w-full border border-white/30 px-2 py-1"
                placeholder="Warrior ID"
                aria-label="Warrior ID"
                name="warrior"
                type="number"
                min="0"
                max="15999"
                required
              />
              <button type="submit" className={pixel.button}>
                Look up ID
              </button>
            </form>
          </details>
        )}
      </div>
    </div>
  );
};

// The connected wallet's entrants, pinned at the top of the live page: where
// each stands, who it fights next and when, and what happened while away.
export const MyWarriors = ({
  event,
  bracket,
  chainNow,
  address,
  onConnect,
  onWatch,
  onSelect,
  actions,
}: {
  event: LiveEvent;
  bracket: SeasonBracket<MountainWarrior> | null;
  chainNow: number;
  address: string | null;
  onConnect: () => void;
  onWatch: WatchFight;
  onSelect: (tokenId: string) => void;
  actions?: Actions;
}) => {
  const owner = address?.toLowerCase() ?? null;
  const mine = useMemo<Mine[]>(
    () =>
      owner === null
        ? []
        : event.entrants
            .filter((entrant) => entrant.owner === owner)
            .map((entrant) => ({
              entrant,
              standing: standing(event, bracket, entrant),
              results: bracket ? results(bracket, entrant.tokenId) : [],
            })),
    [event, bracket, owner],
  );
  return (
    <section aria-labelledby="my-warriors" className="mt-16">
      <h2 id="my-warriors" className={`${metalChrome} text-4xl tracking-wide`}>
        My Warriors
      </h2>
      {owner === null ? (
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <p className="text-sm text-[#f2efe8]/60">
            {withdrawalOpen(event, chainNow)
              ? "Connect your wallet to enter or withdraw a Warrior."
              : signupOpen(event, chainNow)
                ? "Connect your wallet to enter a Warrior."
                : "Connect your wallet to check your Warriors and claim anyone ready to come home."}
          </p>
          <button type="button" className={pixel.button} onClick={onConnect}>
            Connect wallet
          </button>
        </div>
      ) : null}
      {owner !== null && actions && signupOpen(event, chainNow) ? (
        <EnterPanel event={event} chainNow={chainNow} actions={actions} />
      ) : null}
      {owner === null ? null : mine.length === 0 ? (
        <p className="mt-3 text-sm text-[#f2efe8]/60">
          None of this wallet&apos;s Warriors are on the mountain.
        </p>
      ) : (
        <WalletRoster
          key={replayScope(event) + owner}
          mine={mine}
          owner={owner}
          event={event}
          actions={actions}
          onWatch={onWatch}
          onSelect={onSelect}
          chainNow={chainNow}
        />
      )}
    </section>
  );
};
