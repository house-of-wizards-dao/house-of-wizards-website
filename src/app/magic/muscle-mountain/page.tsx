import Image from "next/image";
import { notFound } from "next/navigation";
import { muscleMountainEnabled } from "@/lib/muscle-mountain/enabled";
import { MOUNTAIN_EVENT_NAME } from "@/lib/muscle-mountain/event-name";
import { warriorsWithTraitsMap } from "@/data/warriorsWithTraitsMap";
import { getLocalCharacterImageUrl } from "@/lib/character-image";
import { PROPOSED_ODDS } from "@/lib/muscle-mountain/bracket";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { BracketPreview } from "./bracket-preview";
import { metal, pixelFont } from "./fonts";
import { eventMetadata } from "./link-preview";
import { metalChrome } from "./styles";
import { ScheduleLink, ScheduleOdds } from "./schedule";
import { LORE as lore } from "./lore";
import { Trail } from "./trail";
import { ClaimReminder } from "./live/claim-reminder";
import { ThemeSong } from "./live/theme-song";

export const metadata = eventMetadata({
  title: MOUNTAIN_EVENT_NAME,
  description:
    "Enter your Forgotten Runes Warriors in a one-time tournament or watch from the stands. Only one will be crowned King of Muscle Mountain.",
});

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
      className={`${metal.variable} ${pixelFont.variable} -mt-12 min-h-screen bg-[#120a0d] font-sans text-[#f2efe8]`}
    >
      <header className="relative isolate overflow-hidden">
        <div className="relative h-[42svh] min-h-[15rem] w-full sm:h-auto sm:aspect-[1672/941]">
          <Image
            src="/img/muscle-mountain/hero.png"
            alt="Muscle Mountain. A stone titan flexes beneath a blood-red sky, an arena perched on his shoulders."
            fill
            priority
            sizes="100vw"
            className="object-cover object-[50%_20%]"
          />
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-b from-transparent to-[#120a0d]" />
        </div>
        <div className="mx-auto max-w-6xl px-5 pb-6 text-center sm:px-8">
          <h1 className="font-(family-name:--font-metal) text-[clamp(1.25rem,6vw,2.5rem)] uppercase tracking-[0.08em] text-[#ff5a3c] drop-shadow-[0_0_12px_#ff2a1a80]">
            {MOUNTAIN_EVENT_NAME}
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-[#f2efe8]/75 sm:text-lg">
            {lore.tagline}
          </p>
          <ScheduleLink />
          <ClaimReminder />
          <div className="mt-4">
            <ThemeSong />
          </div>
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
          <ScheduleOdds intro={lore.ledgesIntro} />
        </section>

        <section aria-labelledby="preview-climb">
          <h2
            id="preview-climb"
            className={`${metalChrome} text-5xl tracking-wide sm:text-6xl`}
          >
            Preview the Climb
          </h2>
          <p className="mt-3 text-lg font-semibold text-[#ffd27a]">
            The titan dreams of battles yet to come.
          </p>
          <p className="mt-2 max-w-2xl text-pretty leading-7 text-[#f2efe8]/80">
            Witness a simulated tournament with 16 Warriors. Bring your own
            Warrior along for the ride. No wallet required. No real Warriors
            will be burned or imprisoned.
          </p>
          <BracketPreview warriors={previewWarriors()} odds={PROPOSED_ODDS} />
        </section>
      </main>
    </div>
  );
};

export default MuscleMountainPage;
