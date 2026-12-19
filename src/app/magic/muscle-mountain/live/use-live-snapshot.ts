"use client";
import { useCallback, useState, useEffect } from "react";
import { archiveFolder } from "@/lib/muscle-mountain/archive";
import type { LiveSnapshot } from "@/lib/muscle-mountain/live-types";
import {
  mergeUpdate,
  pollDelay,
  type Update,
} from "@/lib/muscle-mountain/updates";

export const useLiveSnapshot = (season?: number, archived = false) => {
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null);
  const [failed, setFailed] = useState(false);
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(() => Date.now() / 1000);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (archived && season) {
      const controller = new AbortController();
      const loadArchive = async () => {
        try {
          const response = await fetch(
            archiveFolder(season) + "/results.json",
            { signal: controller.signal },
          );
          if (!response.ok) throw new Error("Missing archive");
          const record: LiveSnapshot = await response.json();
          if (
            record.status !== "finished" ||
            record.seasonId !== season ||
            record.source !== "mainnet"
          )
            throw new Error("Incorrect season");
          if (!controller.signal.aborted) setSnapshot(record);
        } catch {
          if (!controller.signal.aborted) setFailed(true);
        }
      };
      void loadArchive();
      return () => controller.abort();
    }
    let previous: LiveSnapshot | null = null;
    let roster: string | null = null,
      etag: string | null = null;
    let timer: ReturnType<typeof setTimeout>;
    let request: AbortController | undefined;
    let followUp = version > 0;
    const load = async () => {
      if (document.hidden || request) return;
      const controller = new AbortController();
      request = controller;
      const headers = new Headers();
      if (roster) headers.set("X-Mountain-Roster", roster);
      if (etag) headers.set("If-None-Match", etag);
      let delay = 10000;
      try {
        const response = await fetch(
          "/api/muscle-mountain/live" + (season ? "?season=" + season : ""),
          { cache: "no-store", headers, signal: controller.signal },
        );
        if (response.status !== 304 && !response.ok)
          throw new Error("Unavailable");
        const changed = response.status !== 304;
        const next: LiveSnapshot | null = changed
          ? mergeUpdate(
              previous,
              (await response.json()) as LiveSnapshot | Update,
            )
          : previous;
        if (!next || controller.signal.aborted) return;
        const chainTime =
          Number(response.headers.get("X-Chain-Time")) ||
          (next.status === "unscheduled" ? 0 : next.chainTime);
        if (changed) setSnapshot(next);
        previous = next;
        roster = response.headers.get("X-Mountain-Roster");
        etag = response.headers.get("ETag");
        setFailed(false);
        if (chainTime) {
          const localTime = Date.now() / 1000;
          setNow(localTime);
          setOffset(chainTime - localTime);
        }
        delay = pollDelay(
          next.status === "unscheduled" ? next : { ...next, chainTime },
        );
        // A mined action may land inside the server's four-second cache.
        if (followUp) {
          delay = 5000;
          followUp = false;
        }
      } catch {
        if (!controller.signal.aborted) {
          setFailed(true);
          roster = null;
          etag = null;
        }
      } finally {
        if (!controller.signal.aborted) {
          request = undefined;
          timer = setTimeout(load, delay);
        }
      }
    };
    const stop = () => {
      clearTimeout(timer);
      request?.abort();
      request = undefined;
    };
    const visibility = () => {
      stop();
      if (!document.hidden) void load();
    };
    document.addEventListener("visibilitychange", visibility);
    void load();
    const tick = setInterval(() => {
      if (!document.hidden) setNow(Date.now() / 1000);
    }, 1000);
    return () => {
      stop();
      clearInterval(tick);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [season, version, archived]);
  return { snapshot, failed, chainNow: now + offset, refresh };
};
