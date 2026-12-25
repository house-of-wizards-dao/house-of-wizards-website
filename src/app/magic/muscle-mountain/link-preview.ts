import type { Metadata } from "next";

// hero.png cropped to the 1200x630 that link previews use.
const image = {
  url: "/img/muscle-mountain/link-preview.jpg",
  width: 1200,
  height: 630,
  alt: "Muscle Mountain. A stone titan flexes beneath a blood-red sky, an arena perched on his shoulders.",
};

// The event pages' metadata, with the titan as a full-width link preview.
export const eventMetadata = (info: {
  title: string;
  description: string;
}): Metadata => ({
  ...info,
  openGraph: { ...info, images: [image] },
  twitter: { ...info, card: "summary_large_image", images: [image] },
  robots: { index: false, follow: false },
});
