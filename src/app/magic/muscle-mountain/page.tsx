import { notFound } from "next/navigation";
import { warriorsWithTraitsMap } from "@/data/warriorsWithTraitsMap";
import { getLocalCharacterImageUrl } from "@/lib/character-image";
import { PROPOSED_ODDS } from "@/lib/muscle-mountain/bracket";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { BracketPreview } from "./bracket-preview";
import { Ledges } from "./ledges";
import { Ridgeline } from "./ridgeline";
import { Trail } from "./trail";

export const metadata = {
  title: "Battle of Muscle Mountain | House of Wizards",
  description:
    "A quarterly tournament for Forgotten Runes Warriors. Enter one Warrior; only one is crowned Champion of Muscle Mountain.",
  robots: { index: false, follow: false },
};

// Shown in development, or in production once MUSCLE_MOUNTAIN_ENABLED=1.
const enabled = () =>
  process.env.NODE_ENV === "development" ||
  process.env.MUSCLE_MOUNTAIN_ENABLED === "1";

// A fixed field for the preview climb. The full Warriors catalog stays on the
// server; only these sixteen names reach the browser.
const PREVIEW_IDS = [
  0, 1, 7, 42, 99, 128, 256, 404, 777, 1000, 1337, 2048, 3000, 4096, 6000, 8000,
];

const previewWarriors = (): MountainWarrior[] =>
  PREVIEW_IDS.map(String).map((tokenId) => ({
    tokenId,
    name: warriorsWithTraitsMap[tokenId]?.name ?? `Warrior #${tokenId}`,
    imageUrl: getLocalCharacterImageUrl("warriors", tokenId),
  }));

const MuscleMountainPage = () => {
  if (!enabled()) notFound();
  return (
    <div className="-mt-12 min-h-screen bg-[#0b1019] font-sans text-[#f2efe8]">
      <header className="relative isolate overflow-hidden bg-[linear-gradient(180deg,#0a0f1c_0%,#1a2238_55%,#3a2a3a_100%)]">
        <Ridgeline className="absolute inset-x-0 bottom-0 -z-10 h-[78%] w-full" />
        <div className="mx-auto max-w-6xl px-5 pb-48 pt-20 sm:px-8 sm:pb-64 sm:pt-28">
          <h1 className="font-extrabold uppercase leading-[0.85] tracking-tight font-stretch-condensed">
            <span className="block text-lg text-[#ff8a4c] sm:text-2xl">
              Battle of
            </span>
            <span className="block text-6xl sm:text-8xl">
              Muscle
            </span>
            <span className="block text-6xl sm:text-8xl">
              Mountain
            </span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-[#f2efe8]/75 sm:text-lg">
            Warriors climb. Some fall and are lost forever. One stands on the
            summit.
          </p>
          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.2em] text-[#f2efe8]/50">
            Season one · Not yet scheduled
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-24 px-5 py-16 sm:px-8">
        <section aria-labelledby="the-climb">
          <h2
            id="the-climb"
            className="text-4xl font-extrabold uppercase tracking-tight font-stretch-condensed sm:text-5xl"
          >
            The climb
          </h2>
          <Trail />
        </section>

        <section aria-labelledby="the-ledges">
          <h2
            id="the-ledges"
            className="text-4xl font-extrabold uppercase tracking-tight font-stretch-condensed sm:text-5xl"
          >
            Higher is deadlier
          </h2>
          <Ledges odds={PROPOSED_ODDS} />
        </section>

        <section aria-labelledby="preview-climb">
          <h2
            id="preview-climb"
            className="text-4xl font-extrabold uppercase tracking-tight font-stretch-condensed sm:text-5xl"
          >
            Watch a climb
          </h2>
          <p className="mt-3 max-w-2xl leading-7 text-[#f2efe8]/65">
            A simulated season: sixteen Warriors, the proposed odds, and fresh
            randomness each time. Send them up one ledge at a time.
          </p>
          <BracketPreview warriors={previewWarriors()} odds={PROPOSED_ODDS} />
        </section>
      </main>
    </div>
  );
};

export default MuscleMountainPage;
