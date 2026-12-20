import Image from "next/image";
import { MountainAmbience } from "./ambient";

// Where each ledge's walking surface sits in the art, in percent of the
// image: its top edge and its left and right ends.
export type Shelf = { top: number; left: number; right: number };
export const SUMMIT: Shelf = { top: 15.6, left: 40, right: 60 };
// Top ledge first.
export const LEDGES: readonly Shelf[] = [
  { top: 29.9, left: 27, right: 73 },
  { top: 45.8, left: 20.5, right: 79.5 },
  { top: 62.2, left: 13.5, right: 86.5 },
  { top: 81.2, left: 5, right: 95 },
];

export const MountainArt = () => (
  <>
    <Image
      src="/img/muscle-mountain/ledges.png"
      alt=""
      fill
      sizes="(min-width: 72rem) 72rem, 64rem"
      className="object-cover [image-rendering:pixelated]"
    />
    <MountainAmbience />
  </>
);
