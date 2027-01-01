"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { renderCharacterPoster } from "@/components/gallery/poster/render-poster";
import { localCharacterContract } from "@/lib/local-character-contract";
import { posterPageHref } from "@/lib/poster/companions";
import {
  POSTER_HEIGHT,
  POSTER_TITLE_SIZE,
  POSTER_WIDTH,
} from "@/lib/poster/layout";
import type { PosterTraitLabel } from "@/lib/poster/labels";
import type { LocalNftCollection } from "@/types/nft-metadata";

type PosterClientData = {
  collection: LocalNftCollection;
  tokenId: string;
  labels: PosterTraitLabel[];
  companionIds: string[];
};

type PosterClientProps = {
  data: PosterClientData;
  fontFamily: string;
};

type PosterView =
  | { kind: "drawing" }
  | { kind: "ready"; src: string }
  | { kind: "failed" };

const posterDrawKey = (data: PosterClientData, fontFamily: string) =>
  [
    data.collection,
    data.tokenId,
    data.companionIds.join(","),
    data.labels.map((label) => `${label.partKey}:${label.text}`).join("|"),
    fontFamily,
  ].join(":");

export const PosterClient = ({ data, fontFamily }: PosterClientProps) => {
  const router = useRouter();
  const drawKey = posterDrawKey(data, fontFamily);
  const [drawnKey, setDrawnKey] = useState<string | null>(null);
  const [view, setView] = useState<PosterView>({ kind: "drawing" });
  const shownView: PosterView =
    drawnKey === drawKey ? view : { kind: "drawing" };

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | undefined;

    const draw = async () => {
      try {
        await document.fonts.load(`700 ${POSTER_TITLE_SIZE}px ${fontFamily}`);
        await document.fonts.ready;
        const blob = await renderCharacterPoster({
          collection: data.collection,
          tokenId: data.tokenId,
          labels: data.labels,
          companionIds: data.companionIds,
          fontFamily,
        });
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setView({ kind: "ready", src: objectUrl });
        setDrawnKey(drawKey);
      } catch {
        if (!cancelled) {
          setView({ kind: "failed" });
          setDrawnKey(drawKey);
        }
        return;
      }
      if (!cancelled) {
        router.replace(
          posterPageHref(data.collection, data.tokenId, data.companionIds),
          { scroll: false },
        );
      }
    };

    void draw();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // drawKey changes when collection, token, companions, labels, or font change.
    // Depending on `data` itself would redraw after the address is replaced.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawKey, router]);

  const characterHref = `/characters/${localCharacterContract(data.collection)}/${data.tokenId}`;
  const posterHref = posterPageHref(
    data.collection,
    data.tokenId,
    data.companionIds,
  );

  const copyPosterLink = async () => {
    await navigator.clipboard.writeText(
      new URL(posterHref, window.location.origin).href,
    );
  };

  const shuffleCompanions = () => {
    router.replace(posterPageHref(data.collection, data.tokenId, []), {
      scroll: false,
    });
    router.refresh();
  };

  const chrome = (
    <div className="flex flex-wrap items-center justify-center gap-4">
      <Link href={characterHref} className="underline">
        Back to character
      </Link>
      {shownView.kind === "ready" && (
        <>
          <a
            href={shownView.src}
            download={`${data.collection}-${data.tokenId}-poster.png`}
            className="underline"
          >
            Download poster
          </a>
          <button
            type="button"
            onClick={() => void copyPosterLink()}
            className="underline"
          >
            Copy link
          </button>
          <button
            type="button"
            onClick={shuffleCompanions}
            className="underline"
          >
            Shuffle
          </button>
        </>
      )}
    </div>
  );

  if (shownView.kind === "drawing") {
    return (
      <div className="flex flex-col items-center gap-4 px-4 pb-8 pt-0">
        <p role="status" className="text-center">
          Making your poster…
        </p>
        {chrome}
      </div>
    );
  }

  if (shownView.kind === "failed") {
    return (
      <div className="flex flex-col items-center gap-4 px-4 pb-8 pt-0">
        <p role="alert" className="text-center">
          The poster could not be drawn.
        </p>
        {chrome}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 px-4 pb-8 pt-0">
      {/* Blob URLs are local canvas output, so a plain img is the right fit. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={shownView.src}
        alt={`${data.collection} ${data.tokenId} poster`}
        width={POSTER_WIDTH}
        height={POSTER_HEIGHT}
        className="h-auto max-h-[80vh] w-auto max-w-full"
      />
      {chrome}
    </div>
  );
};
