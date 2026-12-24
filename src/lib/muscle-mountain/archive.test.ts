import { archiveEvent } from "./archive";
import { liveBracket } from "./live-bracket";
import { event } from "./test-event";
import { tributeFor } from "./warriors";

const finished = event({
  source: "mainnet",
  status: "finished",
  round: 3,
  roundWords: ["11", "22", "33"],
});
finished.contract.chainId = 1;
const bracket = liveBracket(finished);
if (!bracket?.champion) throw new Error("No champion");
finished.fallen = bracket.fallen.length;
finished.imprisoned = bracket.imprisoned.length;
finished.entrants = finished.entrants.map((w) =>
  w.tokenId === bracket.champion?.tokenId ? { ...w, status: "returned" } : w,
);

it("archives a claimed champion and points every portrait at the static copy", () => {
  const archived = archiveEvent(finished, 1);
  expect(archived.entrants[0].imageUrl).toBe(
    "/muscle-mountain/season-1/portraits/0.png",
  );
  expect(liveBracket(archived)?.champion?.tokenId).toBe(
    bracket.champion?.tokenId,
  );
  expect(finished.entrants[0].imageUrl).toBe("");
});
it("refuses incomplete, inconsistent and local exports", () => {
  expect(() => archiveEvent(finished, 2)).toThrow();
  expect(() => archiveEvent({ ...finished, source: "local" }, 1)).toThrow();
  expect(() => archiveEvent({ ...finished, status: "running" }, 1)).toThrow();
  expect(() => archiveEvent({ ...finished, roundWords: [] }, 1)).toThrow();
  expect(() => archiveEvent({ ...finished, fallen: 900 }, 1)).toThrow();
});
it("remembers the companion of a fallen Warrior", () => {
  expect(
    tributeFor({
      ...finished.entrants[0],
      signature: { part: "weapon", name: "Katana", companion: "Robo Dog" },
    }),
  ).toEqual("The Robo Dog still waits for Warrior 0 at the gate.");
});
