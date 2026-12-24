// Run from the repository root with pnpm mountain:archive SEASON.
// Use --portraits-only during sign-up and repeat after the draw.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { muscleMountainConfig } from "../src/config/muscle-mountain";
import { getLocalCharacterImageUrl } from "../src/lib/character-image";
import {
  archiveEvent,
  archiveFolder,
} from "../src/lib/muscle-mountain/archive";
import { readLiveSnapshot } from "../src/lib/muscle-mountain/live";

const isPng = (data: Buffer) =>
  data.length > 32 &&
  data.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" &&
  data.subarray(-8).toString("hex") === "49454e44ae426082";
const save = async (path: string, bytes: Buffer | string) => {
  const temp = path + "." + process.pid + ".tmp";
  await writeFile(temp, bytes);
  await rename(temp, path);
};

const portrait = async (folder: string, id: string) => {
  const file = `${folder}/portraits/${id}.png`;
  const existing = await readFile(file).catch(() => null);
  if (existing && isPng(existing)) return;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(getLocalCharacterImageUrl("warriors", id), {
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!isPng(bytes)) throw new Error("Invalid PNG");
      await save(file, bytes);
      return;
    } catch {
      if (attempt === 3)
        throw new Error("Could not save Warrior #" + id + ". Retry to resume.");
      await delay(attempt * 1500);
    }
  }
};

const main = async () => {
  const [raw, mode, ...extra] = process.argv.slice(2);
  const season = Number(raw);
  if (
    !Number.isSafeInteger(season) ||
    season < 1 ||
    extra.length ||
    (mode && mode !== "--portraits-only")
  )
    throw new Error("Usage: pnpm mountain:archive SEASON [--portraits-only]");
  if (!muscleMountainConfig.address || !process.env.NEXT_PUBLIC_RPC_URL)
    throw new Error(
      "Set the address in src/config/muscle-mountain.ts and NEXT_PUBLIC_RPC_URL in .env.local",
    );
  const event = await readLiveSnapshot(season, "finalized");
  if (
    event.source !== "mainnet" ||
    event.status === "unscheduled" ||
    event.status === "aborted" ||
    (event.status === "signup" && !mode)
  )
    throw new Error(
      "Select a mainnet season with a draw or use --portraits-only for sign-up",
    );
  const record = mode ? null : archiveEvent(event, season);
  const folder = "public" + archiveFolder(season);
  await mkdir(folder + "/portraits", { recursive: true });
  // At most three requests at a time. A failed run leaves reusable portraits
  // and never publishes a partial result file.
  for (let i = 0; i < event.entrants.length; i += 3)
    await Promise.all(
      event.entrants.slice(i, i + 3).map((w) => portrait(folder, w.tokenId)),
    );
  if (record) await save(folder + "/results.json", JSON.stringify(record));
  console.log(
    `Season ${season} · ${event.entrants.length} portraits${record ? " and results" : ""} in ${folder}`,
  );
};

void main().catch((error: unknown) => {
  console.error(
    error instanceof Error
      ? error.message.split("\n")[0]
      : "Could not export the season",
  );
  process.exitCode = 1;
});
