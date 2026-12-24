import Image from "next/image";
import { cn } from "@/lib/utils";
import type { Lore } from "./lore";
import { pixel } from "./pixel";
import { metalChrome } from "./styles";

// One scene for each stop on the climb, in lore order.
const ART = [
  {
    src: "/img/muscle-mountain/climb/base-camp.jpg",
    alt: "An ogre clerk takes sign-ups as Warriors queue at the foot of the mountain.",
  },
  {
    src: "/img/muscle-mountain/climb/the-draw.jpg",
    alt: "Lightning reveals a bracket carved into the mountain as Warriors with byes lounge on a bench.",
  },
  {
    src: "/img/muscle-mountain/climb/the-ascent.jpg",
    alt: "Warriors flip coins on the mountain ledges. Winners climb while losers burn, go to prison, or limp home.",
  },
  {
    src: "/img/muscle-mountain/climb/the-summit.jpg",
    alt: "A dwarf carves the new champion's statue in the Hall of Champions.",
  },
] as const;

// The frames run hotter the higher the climb goes.
const FRAME = [
  pixel.frame,
  pixel.frame,
  pixel.frameHot,
  pixel.frameGold,
] as const;

// The four stops of the climb as a switchback trail: each stop's frame and
// its story on alternate sides, joined by numbered step markers. Stacks on
// mobile.
export const Trail = ({ waypoints }: { waypoints: Lore["waypoints"] }) => (
  <ol className="mt-12 space-y-14 md:space-y-0">
    {waypoints.map((waypoint, index) => {
      const step = String(index + 1).padStart(2, "0");
      const flipped = index % 2 === 1;
      return (
        <li
          key={waypoint.name}
          className="relative grid items-center gap-6 md:grid-cols-2 md:gap-24 md:py-12"
        >
          {/* The pixel frame sets position: relative, so an outer span does
              the absolute placement on the trail. */}
          <span
            aria-hidden
            className="absolute left-1/2 top-1/2 z-20 hidden -translate-x-1/2 -translate-y-1/2 md:block"
          >
            <span
              className={cn(
                pixel.pixelText,
                index === waypoints.length - 1
                  ? pixel.frameGold
                  : pixel.frameHot,
                pixel.stone,
                "flex size-14 items-center justify-center text-lg font-bold text-[#fff3c4]",
              )}
            >
              {step}
            </span>
          </span>
          <div
            className={cn(
              FRAME[index],
              "relative aspect-video overflow-hidden bg-[#1c1014]",
              flipped && "md:order-2",
            )}
          >
            <Image
              src={ART[index].src}
              alt={ART[index].alt}
              fill
              sizes="(min-width: 72rem) 34rem, (min-width: 768px) 45vw, 100vw"
              className="object-cover transition-transform duration-700 hover:scale-105"
            />
          </div>
          <div
            className={cn(
              "relative z-20",
              flipped && "md:order-1 md:text-right",
            )}
          >
            <p
              className={cn(
                pixel.pixelText,
                "text-xs uppercase tracking-[0.25em] text-[#ff5a3c]",
              )}
            >
              Step {step}
            </p>
            <h3 className={`${metalChrome} mt-1 text-4xl tracking-wide`}>
              {waypoint.name}
            </h3>
            <p className="mt-3 text-pretty leading-7 text-[#f2efe8]/70">
              {waypoint.text}
            </p>
          </div>
        </li>
      );
    })}
  </ol>
);
