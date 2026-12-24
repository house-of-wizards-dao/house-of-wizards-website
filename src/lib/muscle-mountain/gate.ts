import { openingDraw } from "./bracket";
import type { LiveEvent } from "./live-types";

export type Schedule = Pick<
  LiveEvent,
  "status" | "chainTime" | "signupStart" | "signupEnd" | "minEntrants" | "odds"
> & { count: number };

export const gate = (
  event: Pick<LiveEvent, "status" | "signupStart" | "signupEnd">,
  now: number,
) => {
  if (event.status !== "signup") return event.status;
  if (now < event.signupStart) return "scheduled";
  if (!event.signupEnd) return "recruiting";
  return now < event.signupEnd ? "countdown" : "closed";
};

export const signupOpen = (event: LiveEvent, now: number) => {
  const stage = gate(event, now);
  return stage === "recruiting" || stage === "countdown";
};

// Withdrawals end when the field reaches the minimum and the countdown starts.
export const withdrawalOpen = (event: LiveEvent, now: number) =>
  gate(event, now) === "recruiting";

export const dateLabel = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

export const gateMessage = (event: Schedule, now: number) => {
  const count = event.count.toLocaleString("en-US");
  switch (gate(event, now)) {
    case "scheduled":
      return {
        title: "Sign-ups open soon",
        detail: `The gate opens ${dateLabel(event.signupStart)}.`,
        live: false,
      };
    case "recruiting":
      return {
        title: "Sign-ups are open",
        detail: `${count} ${event.count === 1 ? "Warrior" : "Warriors"} at base camp. Warrior ${event.minEntrants} seals the trail behind everyone and starts the 24-hour countdown.`,
        live: true,
      };
    case "countdown":
      return {
        title: "Last call",
        detail: `${count} Warriors entered. The gate closes ${dateLabel(event.signupEnd)}. Every entry is final.`,
        live: true,
      };
    case "closed":
      return {
        title: "The gate is closed",
        detail: `${count} Warriors await the draw. ${openingDraw(event.count)}`,
        live: true,
      };
    case "seeding":
      return {
        title: "Drawing the bracket",
        detail: "The oracle is shuffling the field. No peeking.",
        live: true,
      };
    case "running":
      return {
        title: "The climb is underway",
        detail: `${count} Warriors entered.`,
        live: true,
      };
    case "finished":
      return {
        title: "The climb is complete",
        detail: "Relive the final or bring your Warrior home.",
        live: false,
      };
    case "aborted":
      return {
        title: "The climb was stopped",
        detail: "Check your Warriors and claim anyone still on the mountain.",
        live: false,
      };
  }
};
