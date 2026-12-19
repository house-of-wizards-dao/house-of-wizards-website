import { event } from "./test-event";
import { mergeUpdate, pollDelay, type Update } from "./updates";

it("keeps names and owners when only custody changes", () => {
  const previous = event({});
  const { entrants, ...meta } = previous;
  const update: Update = {
    ...meta,
    changes: entrants.map(() => ["returned", 1]),
  };
  const next = mergeUpdate(previous, update);
  if (next.status === "unscheduled") throw new Error("lost season");
  expect(next.entrants[0]).toEqual({
    ...entrants[0],
    status: "returned",
    roundOut: 1,
  });
  expect(() => mergeUpdate(null, update)).toThrow();
  expect(() => mergeUpdate(event({ seasonId: 2 }), update)).toThrow();
  expect(() => mergeUpdate(previous, { ...update, changes: [] })).toThrow();
});
it("polls slowly between rounds and wakes for the next move", () => {
  const live = event({ source: "mainnet" });
  expect(pollDelay(live)).toBe(120000);
  expect(pollDelay({ ...live, nextRoundAt: 20 })).toBe(20000);
  expect(pollDelay({ ...live, randomnessReady: true })).toBe(8000);
  expect(pollDelay({ ...live, status: "finished" })).toBe(300000);
});
