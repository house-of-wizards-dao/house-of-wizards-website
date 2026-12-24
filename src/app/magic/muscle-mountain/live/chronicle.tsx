"use client";
import { useState } from "react";
import Image from "next/image";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { cn } from "@/lib/utils";
import { Summit } from "../bracket-parts";
import { metalChrome } from "../styles";
import { pixel } from "../pixel";

const PAGE = 32;
export const Chronicle = ({
  champion,
  entrants,
  onSelect,
}: {
  champion: MountainWarrior;
  entrants: readonly MountainWarrior[];
  onSelect: (id: string) => void;
}) => {
  const [page, setPage] = useState(0);
  const pages = Math.ceil(entrants.length / PAGE);
  return (
    <section aria-labelledby="chronicle" className="mt-8">
      <div
        className={cn(
          pixel.frameGold,
          "relative isolate overflow-hidden bg-[#120a0d] px-5 py-8 text-center",
        )}
      >
        <Image
          fill
          sizes="(max-width:1152px) 100vw,1152px"
          className="-z-20 object-cover object-center"
          alt=""
          src="/img/muscle-mountain/climb/the-summit.jpg"
        />
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse,#120a0de6_15%,#120a0d44_95%)]" />
        <h2 id="chronicle" className={cn(metalChrome, "text-4xl sm:text-5xl")}>
          Hall of Champions
        </h2>
        <div className="mt-4">
          <Summit champion={champion} />
        </div>
        <button
          type="button"
          onClick={() => onSelect(champion.tokenId)}
          className={cn(pixel.buttonOn, "mt-4")}
        >
          See the winning run
        </button>
      </div>
      <h3 className={cn(metalChrome, "mt-8 text-center text-3xl")}>
        The Chronicle of Muscle Mountain
      </h3>
      <p className="mx-auto mt-2 text-center text-[#ffd27a]">
        The titan forgot his own name. He remembers every Warrior who climbed.
      </p>
      <ol
        start={page * PAGE + 1}
        className="mt-5 grid gap-x-5 gap-y-1 sm:grid-cols-2 lg:grid-cols-3"
      >
        {entrants.slice(page * PAGE, (page + 1) * PAGE).map((w) => (
          <li key={w.tokenId} className="min-w-0">
            <button
              type="button"
              onClick={() => onSelect(w.tokenId)}
              className={cn(
                "w-full truncate border-b border-[#ffd27a]/15 py-2 text-left text-sm hover:text-[#ffd27a]",
                w.tokenId === champion.tokenId && "text-[#ffd27a]",
              )}
            >
              <span className={cn(pixel.pixelText, "mr-2 text-[#ffb580]")}>
                #{w.tokenId}
              </span>
              {w.name}
            </button>
          </li>
        ))}
      </ol>
      {pages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            className={pixel.button}
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          <span aria-live="polite">
            {page + 1} / {pages}
          </span>
          <button
            type="button"
            className={pixel.button}
            disabled={page + 1 === pages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
};
