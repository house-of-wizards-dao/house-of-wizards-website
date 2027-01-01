import { getPosterPageData } from "./poster-page";
import { posterArtUrl } from "@/lib/poster/image-url";

it("returns null for an unknown collection or token", () => {
  expect(getPosterPageData("beasts", "1", undefined)).toBeNull();
  expect(getPosterPageData("wizards", "999999", undefined)).toBeNull();
  expect(getPosterPageData("souls", "0", undefined)).toBeNull();
});

it("loads wizard traits and completes companions", () => {
  const data = getPosterPageData("wizards", "0", "1,2");
  expect(data?.collection).toBe("wizards");
  expect(data?.tokenId).toBe("0");
  expect(data?.labels.length).toBeGreaterThan(0);
  expect(data?.companionIds).toHaveLength(26);
  expect(data?.companionIds.slice(0, 2)).toEqual(["1", "2"]);
  expect(data?.companionIds).not.toContain("0");
});

it("builds the transparent art url", () => {
  expect(posterArtUrl("souls", "8500")).toBe(
    "https://www.forgottenrunes.com/api/art/souls/8500/nobg.png",
  );
});
