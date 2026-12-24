import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { muscleMountainEnabled } from "@/lib/muscle-mountain/enabled";
import { readLiveSnapshot } from "@/lib/muscle-mountain/live";
import type { LiveSnapshot } from "@/lib/muscle-mountain/live-types";
import type { Update } from "@/lib/muscle-mountain/updates";

const digest = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("base64url");

// The roster stays fixed after the draw. On subsequent requests send only
// changes to standings, or just the chain clock if the standings also match.
const prepare = (event: LiveSnapshot) => {
  if (event.status === "unscheduled") return { event, summary: null };
  const { entrants, ...meta } = event;
  const roster = digest([
    event.contract,
    event.seasonId,
    entrants.map(({ tokenId, owner }) => [tokenId, owner]),
  ]);
  const update: Update = {
    ...meta,
    changes: entrants.map((w) => [w.status, w.roundOut]),
  };
  const etag = '"' + digest({ ...update, chainTime: undefined, roster }) + '"';
  const summary = {
    status: event.status,
    chainTime: event.chainTime,
    signupStart: event.signupStart,
    signupEnd: event.signupEnd,
    minEntrants: event.minEntrants,
    odds: event.odds,
    count: entrants.length,
  };
  return { event, update, summary, roster, etag };
};

type Cached = { at: number; snapshot: Promise<ReturnType<typeof prepare>> };
const cache = new Map<string | null, Cached>();

export const GET = async (request: Request) => {
  if (!muscleMountainEnabled())
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  const params = new URL(request.url).searchParams;
  const season = params.get("season");
  if (
    season !== null &&
    (!/^[1-9]\d*$/.test(season) || !Number.isSafeInteger(Number(season)))
  )
    return NextResponse.json({ error: "Invalid season" }, { status: 400 });
  const headers = new Headers({ "Cache-Control": "no-store" });
  let cached = cache.get(season);
  if (!cached || Date.now() - cached.at > 4000) {
    cached = {
      at: Date.now(),
      snapshot: readLiveSnapshot(season ? Number(season) : undefined).then(
        prepare,
      ),
    };
    // Bound the number of historical snapshots held for shared links.
    if (!cache.has(season) && cache.size >= 3) {
      const oldest = [...cache.keys()].find((key) => key !== null);
      if (oldest) cache.delete(oldest);
    }
    cache.set(season, cached);
  }
  try {
    const data = await cached.snapshot;
    if (params.has("summary"))
      return NextResponse.json(data.summary, { headers });
    if (data.roster) {
      headers.set("X-Chain-Time", String(data.event.chainTime));
      headers.set("X-Mountain-Roster", data.roster);
      headers.set("ETag", data.etag);
      if (request.headers.get("X-Mountain-Roster") === data.roster) {
        if (request.headers.get("If-None-Match") === data.etag)
          return new NextResponse(null, { status: 304, headers });
        return NextResponse.json(data.update, { headers });
      }
    }
    return NextResponse.json(data.event, { headers });
  } catch (error) {
    if (cached === cache.get(season)) cache.delete(season);
    return NextResponse.json(
      { error: "Season unavailable" },
      { status: error instanceof RangeError ? 404 : 503 },
    );
  }
};
