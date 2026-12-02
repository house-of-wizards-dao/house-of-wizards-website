"use client";

import type { ImageLoaderProps } from "next/image";
import manifest from "./static-manifest.json";

type StaticImage = { hash: string; widths: number[] };
const images: Record<string, StaticImage | undefined> = manifest;

/** Select a file produced before Next.js builds; this never transforms an image. */
const staticImageLoader = ({ src, width }: ImageLoaderProps): string => {
  if (!src.startsWith("/img/")) return src;
  let path: string;
  try {
    path = decodeURIComponent(src.split(/[?#]/)[0]);
  } catch {
    return src;
  }
  const image = images[path];
  if (!image) return src;
  const size =
    image.widths.find((candidate) => candidate >= width) ?? image.widths.at(-1);
  return `/images/generated/${image.hash}-${size}.webp`;
};

export default staticImageLoader;
