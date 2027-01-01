import { posterCompanionSlots, posterTraitPosition } from "@/lib/poster/layout";
import { renderCharacterPoster } from "./render-poster";

it("places 26 companion slots", () => {
  expect(posterCompanionSlots()).toHaveLength(26);
});

it("places wizard and warrior trait labels", () => {
  expect(posterTraitPosition("wizards", "head").x).toBeGreaterThan(0);
  expect(posterTraitPosition("warriors", "shield").y).toBeGreaterThan(0);
});

it("fails when the featured art cannot load", async () => {
  const original = globalThis.Image;
  class BrokenImage {
    crossOrigin = "";
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_value: string) {
      queueMicrotask(() => this.onerror?.());
    }
  }
  // @ts-expect-error test double
  globalThis.Image = BrokenImage;

  try {
    await expect(
      renderCharacterPoster({
        collection: "wizards",
        tokenId: "0",
        labels: [],
        companionIds: [],
        fontFamily: "sans-serif",
      }),
    ).rejects.toThrow("Poster art unavailable");
  } finally {
    globalThis.Image = original;
  }
});
