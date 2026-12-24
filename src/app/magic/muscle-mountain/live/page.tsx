import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { muscleMountainEnabled } from "@/lib/muscle-mountain/enabled";
import { MOUNTAIN_EVENT_NAME } from "@/lib/muscle-mountain/event-name";
import { metal, pixelFont } from "../fonts";
import { ambient } from "../ambient";
import { LORE } from "../lore";
import { LiveView } from "./live-view";

const eventInfo = {
  title: `Live: ${MOUNTAIN_EVENT_NAME}`,
  description:
    "Follow your favorite Warriors up Muscle Mountain. Watch the fights, honor the fallen, and see who takes the crown.",
};

export const metadata = {
  ...eventInfo,
  openGraph: eventInfo,
  twitter: eventInfo,
  robots: { index: false, follow: false },
};

const LivePage = async ({
  searchParams,
}: {
  searchParams: Promise<{
    season?: string;
    fight?: string;
    warrior?: string;
    results?: string;
    mine?: string;
    archive?: string;
  }>;
}) => {
  const {
    season: requested,
    fight,
    warrior,
    results,
    mine,
    archive,
  } = await searchParams;
  const published = process.env.MUSCLE_MOUNTAIN_ARCHIVE_SEASON;
  const season =
    requested ?? (archive === "0" ? undefined : published || undefined);
  const archived =
    archive === "1" ||
    (!!published &&
      season === published &&
      results !== "1" &&
      mine !== "1" &&
      archive !== "0");
  if (archived && !season) notFound();
  if (
    (fight !== undefined &&
      (typeof fight !== "string" || !/^\d{1,3}-\d{1,6}$/.test(fight))) ||
    (warrior !== undefined &&
      (typeof warrior !== "string" || !/^\d{1,6}$/.test(warrior)))
  )
    notFound();
  if (
    season !== undefined &&
    (typeof season !== "string" ||
      !/^[1-9]\d*$/.test(season) ||
      !Number.isSafeInteger(Number(season)))
  )
    notFound();
  if (!muscleMountainEnabled()) notFound();
  return (
    <div
      className={`${metal.variable} ${pixelFont.variable} -mt-12 min-h-screen bg-[#120a0d] font-sans text-[#f2efe8]`}
    >
      <header
        className={
          fight
            ? "relative isolate h-16 overflow-hidden"
            : "relative isolate h-44 overflow-hidden sm:h-48 lg:h-56"
        }
      >
        <h1 className="sr-only">{MOUNTAIN_EVENT_NAME} live</h1>
        <Image
          src="/img/muscle-mountain/hero.png"
          alt=""
          fill
          priority
          sizes="100vw"
          className={`${ambient.breathe} object-cover object-[50%_10%]`}
        />
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-b from-transparent to-[#120a0d]" />
      </header>
      <main className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
        <LiveView
          key={[season, fight, warrior, results, mine, archived].join(":")}
          view={{
            mine: mine === "1",
            replay: fight,
            warrior,
            results: results === "1",
            archived,
          }}
          season={season ? Number(season) : undefined}
          fates={LORE.fates}
          fight={LORE.fight}
          memorial={LORE.memorial}
        />
        <p className="mt-16 text-center text-sm text-[#f2efe8]/50">
          <Link
            href="/magic/muscle-mountain"
            className="underline hover:text-[#f2efe8]"
          >
            How the mountain works
          </Link>
        </p>
      </main>
    </div>
  );
};

export default LivePage;
