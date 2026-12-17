import { NextResponse } from "next/server";
import { muscleMountainEnabled } from "@/lib/muscle-mountain/enabled";
import { readLiveSnapshot } from "@/lib/muscle-mountain/live";
import type { LiveSnapshot } from "@/lib/muscle-mountain/live-types";

// Many viewers poll at once: share one chain read for a few seconds.
const FRESH_MS = 4000;
let cached: { at: number; snapshot: Promise<LiveSnapshot> } | null = null;

export const GET = async () => {
  if (!muscleMountainEnabled())
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!cached || Date.now() - cached.at > FRESH_MS) {
    const snapshot = readLiveSnapshot();
    cached = { at: Date.now(), snapshot };
    // A failed read must not be served to everyone for the next few seconds.
    snapshot.catch(() => {
      if (cached?.snapshot === snapshot) cached = null;
    });
  }
  try {
    return NextResponse.json(await cached.snapshot, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "The mountain is not answering. Try again shortly." },
      { status: 503 },
    );
  }
};
