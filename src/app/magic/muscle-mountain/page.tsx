import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { muscleMountainEnabled } from "@/lib/muscle-mountain/enabled";
import { warriorsWithTraitsMap } from "@/data/warriorsWithTraitsMap";
import { getLocalCharacterImageUrl } from "@/lib/character-image";
import { PROPOSED_ODDS } from "@/lib/muscle-mountain/bracket";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { BracketPreview } from "./bracket-preview";
import { metal } from "./fonts";
import { metalChrome } from "./styles";
import { Ledges } from "./ledges";
import { LORE as lore } from "./lore";
import { Trail } from "./trail";

export const metadata = {
  title: "Battle of Muscle Mountain | House of Wizards",
  description:
    "A one-time tournament for Forgotten Runes Warriors. Enter as many Warriors as you dare; only one is crowned Champion of Muscle Mountain.",
  robots: { index: false, follow: false },
};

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
  if (!muscleMountainEnabled()) notFound();
  return (
    <div
      className={`${metal.variable} -mt-12 min-h-screen bg-[#120a0d] font-sans text-[#f2efe8]`}
    >
      <header className="relative isolate overflow-hidden">
        <h1 className="sr-only">Battle of Muscle Mountain</h1>
        <div className="relative h-[70vh] min-h-[22rem] w-full sm:h-auto sm:aspect-[1672/941]">
          <Image
            src="/img/muscle-mountain/hero.png"
            alt="A colossal stone titan flexing both arms, with a fortress arena on its shoulders, under a blood-red sky with lightning and the words Muscle Mountain"
            fill
            priority
            sizes="100vw"
            className="object-cover object-[50%_20%]"
          />
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-b from-transparent to-[#120a0d]" />
        </div>
        <div className="mx-auto max-w-6xl px-5 pb-6 text-center sm:px-8">
          <p className="font-(family-name:--font-metal) text-2xl uppercase tracking-[0.2em] text-[#ff5a3c] drop-shadow-[0_0_12px_#ff2a1a80]">
            Battle of Muscle Mountain
          </p>
          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-[#f2efe8]/75 sm:text-lg">
            {lore.tagline}
          </p>
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-[#f2efe8]/50">
            One time only · Not yet scheduled
          </p>
          <Link
            href="/magic/muscle-mountain/live"
            className="mt-6 inline-block bg-[#ff5a3c] px-6 py-3 text-sm font-extrabold uppercase tracking-wide text-[#120a0d] hover:bg-[#ff7a5c]"
          >
            Watch the climb live
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-24 px-5 py-16 sm:px-8">
        <section aria-labelledby="the-legend" className="mx-auto max-w-3xl">
          <h2
            id="the-legend"
            className={`${metalChrome} text-center text-5xl tracking-wide sm:text-6xl`}
          >
            {lore.legendTitle}
          </h2>
          <div className="mt-8 space-y-5 text-lg leading-8 text-[#f2efe8]/80">
            {lore.legend.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>

        <section aria-labelledby="the-climb">
          <h2
            id="the-climb"
            className={`${metalChrome} text-5xl tracking-wide sm:text-6xl`}
          >
            The climb
          </h2>
          <Trail waypoints={lore.waypoints} />
        </section>

        <section aria-labelledby="the-ledges">
          <h2
            id="the-ledges"
            className={`${metalChrome} text-5xl tracking-wide sm:text-6xl`}
          >
            Higher is deadlier
          </h2>
          <Ledges odds={PROPOSED_ODDS} intro={lore.ledgesIntro} />
        </section>

        <section aria-labelledby="preview-climb">
          <h2
            id="preview-climb"
            className={`${metalChrome} text-5xl tracking-wide sm:text-6xl`}
          >
            Watch a climb
          </h2>
          <p className="mt-3 max-w-2xl leading-7 text-[#f2efe8]/65">
            A simulated climb: sixteen Warriors, the proposed odds, and fresh
            randomness each time. Send them up one ledge at a time.
          </p>
          <BracketPreview
            warriors={previewWarriors()}
            odds={PROPOSED_ODDS}
            fates={lore.fates}
          />
        </section>
      </main>
    </div>
  );
};

export default MuscleMountainPage;
