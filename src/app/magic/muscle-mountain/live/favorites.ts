import { useState } from "react";
import type { LiveEvent } from "@/lib/muscle-mountain/live-types";

const read = (key: string): string[] => {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    if (Array.isArray(value))
      return value.filter(
        (id: unknown): id is string =>
          typeof id === "string" && /^\d+$/.test(id),
      );
  } catch {
    // Storage is optional. Following works in memory too.
  }
  return [];
};

export const useFavorites = (event: LiveEvent) => {
  const key = `muscle-mountain:following:${event.contract.chainId}:${event.contract.mountain}:${event.seasonId}`;
  const [ids, setIds] = useState(() => read(key));
  const toggle = (id: string) => {
    const next = ids.includes(id) ? ids.filter((f) => f !== id) : [...ids, id];
    setIds(next);
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Keep the in-memory list when storage is unavailable.
    }
  };
  return { ids, toggle };
};
