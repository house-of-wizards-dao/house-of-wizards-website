import { roundName, type RoundOdds, type SeasonBracket } from "./bracket";
import { warriorPath, type WarriorPath } from "./live-bracket";
import type { LiveEntrant, LiveEvent } from "./live-types";
import type { MountainWarrior } from "./warriors";

type Step = WarriorPath["steps"][number];
type LostResult = Extract<Step["result"], "fell" | "imprisoned" | "freed">;

// Where one entered Warrior stands right now, for its owner's "My Warriors"
// panel.
export type Standing =
  // Sign-up is open or the bracket is still being drawn.
  | { kind: "entered" }
  // Has an opponent in a round that hasn't settled yet.
  | {
      kind: "drawn";
      round: number;
      roundName: string;
      opponent: MountainWarrior;
      matchIndex: number;
      // The odds this Warrior faces if it loses.
      odds: RoundOdds;
      // Unix seconds the round may start, or null once its fights are settling.
      startsAt: number | null;
    }
  // Through to the next round; the opponent is decided by a fight that hasn't
  // settled yet.
  | { kind: "through"; nextRoundName: string; bye: boolean }
  | { kind: "champion" }
  | {
      kind: "out";
      round: number;
      roundName: string;
      fate: LostResult;
      by: MountainWarrior | null;
      matchIndex: number;
    }
  // The event was aborted; the Warrior can be claimed back.
  | { kind: "refunded"; claimed: boolean };

const isLoss = (result: Step["result"]): result is LostResult =>
  result === "fell" || result === "imprisoned" || result === "freed";

export const standing = (
  event: LiveEvent,
  bracket: SeasonBracket<MountainWarrior> | null,
  entrant: LiveEntrant,
): Standing => {
  if (event.status === "aborted") {
    if (
      entrant.status === "entered" ||
      (entrant.status === "returned" && !entrant.roundOut)
    )
      return { kind: "refunded", claimed: entrant.status === "returned" };
    const round = entrant.roundOut;
    const path = bracket && warriorPath(bracket, entrant.tokenId);
    return {
      kind: "out",
      round,
      roundName: roundName(event.totalRounds, round, event.byes),
      by: path?.steps.at(-1)?.opponent ?? null,
      matchIndex: path?.steps.at(-1)?.matchIndex ?? 0,
      fate:
        entrant.status === "fallen"
          ? "fell"
          : entrant.status === "imprisoned"
            ? "imprisoned"
            : "freed",
    };
  }
  if (!bracket) return { kind: "entered" };
  if (entrant.status === "champion") return { kind: "champion" };
  const path = warriorPath(bracket, entrant.tokenId);
  const last = path?.steps.at(-1);
  if (!last) return { kind: "entered" };

  if (isLoss(last.result) && last.opponent)
    return {
      kind: "out",
      round: last.round,
      roundName: last.name,
      fate: last.result,
      by: last.opponent,
      matchIndex: last.matchIndex,
    };
  if (last.result === "pending" && last.opponent) {
    const settling = event.randomnessReady && last.round === event.round;
    return {
      kind: "drawn",
      round: last.round,
      roundName: last.name,
      opponent: last.opponent,
      matchIndex: last.matchIndex,
      odds: last.odds,
      startsAt: settling ? null : event.nextRoundAt,
    };
  }
  if (last.round >= event.totalRounds) return { kind: "champion" };
  return {
    kind: "through",
    bye: last.result === "bye",
    nextRoundName: roundName(event.totalRounds, last.round + 1),
  };
};

// Results a Warrior has had so far, oldest first: wins and its loss, if any.
export type Result = {
  round: number;
  roundName: string;
  matchIndex: number;
  opponent: MountainWarrior;
  outcome: "won" | LostResult;
};

export const results = (
  bracket: SeasonBracket<MountainWarrior>,
  tokenId: string,
): Result[] =>
  (warriorPath(bracket, tokenId)?.steps ?? []).flatMap((step) =>
    step.opponent && (step.result === "won" || isLoss(step.result))
      ? [
          {
            round: step.round,
            roundName: step.name,
            matchIndex: step.matchIndex,
            opponent: step.opponent,
            outcome: step.result,
          },
        ]
      : [],
  );
