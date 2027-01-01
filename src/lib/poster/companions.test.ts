import {
  chooseGalleryCompanionIds,
  completeCompanionIds,
  parseCompanionQuery,
  posterPageHref,
} from "./companions";

const pool = ["0", "1", "2", "3", "4"];

it("reads a comma-separated companion query", () => {
  expect(parseCompanionQuery("1,2,2,nope")).toEqual(["1", "2", "2", "nope"]);
  expect(parseCompanionQuery(undefined)).toEqual([]);
});

it("keeps supplied ids, drops the featured token, and fills to 26", () => {
  const ids = completeCompanionIds({
    tokenId: "0",
    supplied: ["0", "1", "1", "9"],
    pool: Array.from({ length: 40 }, (_, index) => String(index)),
    random: () => 0,
  });

  expect(ids).toHaveLength(26);
  expect(ids[0]).toBe("1");
  expect(ids).not.toContain("0");
  expect(new Set(ids).size).toBe(26);
});

it("chooses at most 26 wallet companions and skips the featured token", () => {
  const walletIds = ["7", ...Array.from({ length: 30 }, (_, index) => String(index))];
  const chosen = chooseGalleryCompanionIds({
    tokenId: "7",
    walletIds,
    random: () => 0,
  });

  expect(chosen).toHaveLength(26);
  expect(chosen).not.toContain("7");
});

it("builds the poster page href", () => {
  expect(posterPageHref("warriors", "8679", ["1", "2"])).toBe(
    "/gallery/poster/warriors/8679?companions=1,2",
  );
  expect(posterPageHref("souls", "8500", [])).toBe(
    "/gallery/poster/souls/8500",
  );
});
