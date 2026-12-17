import { Metal_Mania } from "next/font/google";

// Self-hosted by Next.js at build time; the browser never calls Google.
export const metal = Metal_Mania({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-metal",
  display: "swap",
});
