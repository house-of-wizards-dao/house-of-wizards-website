import type { LiveEvent, LiveSnapshot, LiveEntrant } from "./live-types";

export type Update = Omit<LiveEvent, "entrants"> & {
  changes: [LiveEntrant["status"], number][];
};

export const mergeUpdate = (
  previous: LiveSnapshot | null,
  next: LiveSnapshot | Update,
): LiveSnapshot => {
  if (!("changes" in next)) return next;
  const { changes, ...event } = next;
  if (
    !previous ||
    previous.status === "unscheduled" ||
    previous.seasonId !== event.seasonId ||
    previous.contract.mountain !== event.contract.mountain ||
    previous.entrants.length !== changes.length
  )
    throw new Error("Roster changed");
  return {
    ...event,
    entrants: previous.entrants.map((w, i) => ({
      ...w,
      status: changes[i][0],
      roundOut: changes[i][1],
    })),
  };
};

export const pollDelay = (event: LiveSnapshot) => {
  if (event.source === "local") return 4000;
  if (event.status === "unscheduled") return 60000;
  if (event.status === "finished" || event.status === "aborted") return 300000;
  const until = (target: number, idle: number) =>
    Math.min(idle, Math.max(8000, (target - event.chainTime) * 1000));
  if (event.status === "signup") {
    if (event.signupStart > event.chainTime)
      return until(event.signupStart, 60000);
    return event.signupEnd ? until(event.signupEnd, 20000) : 20000;
  }
  if (event.status === "running" && !event.randomnessReady)
    return until(event.nextRoundAt, 120000);
  return 8000;
};
