import type { LiveEvent } from "@/lib/muscle-mountain/live-types";

export const replayScope = ({ contract, seasonId }: LiveEvent) =>
  `muscle-mountain:watched:${contract.chainId}:${contract.mountain}:${seasonId}`;

// Tells the rest of this tab; other tabs hear the browser's storage event.
const WATCHED = "muscle-mountain:watched";

export const subscribeWatched = (onChange: () => void) => {
  const events = ["pageshow", "storage", WATCHED];
  for (const name of events) window.addEventListener(name, onChange);
  return () => {
    for (const name of events) window.removeEventListener(name, onChange);
  };
};

export const storedWatched = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    // Storage can be unavailable in private browsing.
    return null;
  }
};

export const parseWatched = (stored: string | null): Set<string> => {
  try {
    const items: unknown = JSON.parse(stored ?? "[]");
    if (Array.isArray(items))
      return new Set(items.filter((s): s is string => typeof s === "string"));
  } catch {
    // Treat a damaged record as nothing watched.
  }
  return new Set();
};

export const readWatched = (key: string) => parseWatched(storedWatched(key));

export const markWatched = (key: string, fights: string[]) => {
  const next = readWatched(key);
  for (const fight of fights) next.add(fight);
  try {
    localStorage.setItem(key, JSON.stringify([...next]));
    window.dispatchEvent(new Event(WATCHED));
  } catch {
    // The open recap can still reveal results in memory.
  }
  return next;
};

// Keep the wallet out of shareable URLs. Credit a watch only when the
// matching personal replay reaches its roll in the tab that requested it.
export const startReplay = (scope: string, owner: string, fight: string) => {
  try {
    sessionStorage.setItem(scope + ":" + fight, owner);
  } catch {
    // A shared link still plays without storage.
  }
};

export const finishReplay = (scope: string, fight: string) => {
  try {
    const key = scope + ":" + fight;
    const owner = sessionStorage.getItem(key);
    if (!owner) return;
    markWatched(scope + ":" + owner, [fight]);
    sessionStorage.removeItem(key);
  } catch {
    // Allow playback even when the browser blocks storage.
  }
};
