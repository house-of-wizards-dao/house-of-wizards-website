import { Metal_Mania, Pixelify_Sans } from "next/font/google";

// Self-hosted by Next.js at build time; the browser never calls Google.
export const metal = Metal_Mania({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-metal",
  display: "swap",
});

// Pixel lettering for labels and numbers, to match the hero art.
export const pixelFont = Pixelify_Sans({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-pixel",
  display: "swap",
});
