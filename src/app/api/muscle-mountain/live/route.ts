import { NextResponse } from "next/server";
import { muscleMountainEnabled } from "@/lib/muscle-mountain/enabled";
import { readLiveSnapshot } from "@/lib/muscle-mountain/live";
import type { LiveSnapshot } from "@/lib/muscle-mountain/live-types";

// Many viewers poll at once: share one chain read for a few seconds.
const FRESH_MS = 4000;
let cached: { at: number; snapshot: Promise<LiveSnapshot> } | null = null;

export const GET = async (request: Request) => {
  if (!muscleMountainEnabled())
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  const season = new URL(request.url).searchParams.get("season");
  if (season !== null) {
    if (!/^[1-9]\d*$/.test(season) || !Number.isSafeInteger(Number(season)))
      return NextResponse.json({ error: "Invalid season" }, { status: 400 });
    try {
      return NextResponse.json(await readLiveSnapshot(Number(season)), {
        headers: { "Cache-Control": "no-store" },
      });
    } catch (error) {
      return NextResponse.json(
        { error: "Season unavailable" },
        { status: error instanceof RangeError ? 404 : 503 },
      );
    }
  }
  if (!cached || Date.now() - cached.at > FRESH_MS) {
    const snapshot = readLiveSnapshot();
    cached = { at: Date.now(), snapshot };
    // A failed read must not be served to everyone for the next few seconds.
    snapshot.catch(() => {
      if (cached?.snapshot === snapshot) cached = null;
    });
  }
  try {
    const event = await cached.snapshot;
    if (new URL(request.url).searchParams.has("summary")) {
      const summary =
        event.status === "unscheduled"
          ? null
          : {
              status: event.status,
              chainTime: event.chainTime,
              signupStart: event.signupStart,
              signupEnd: event.signupEnd,
              minEntrants: event.minEntrants,
              odds: event.odds,
              count: event.entrants.length,
            };
      return NextResponse.json(summary);
    }
    return NextResponse.json(event, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "The mountain is not answering. Try again shortly." },
      { status: 503 },
    );
  }
};
