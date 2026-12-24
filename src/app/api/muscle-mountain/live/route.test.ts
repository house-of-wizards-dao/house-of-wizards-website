/** @jest-environment node */
import { readLiveSnapshot } from "@/lib/muscle-mountain/live";
import { event } from "@/lib/muscle-mountain/test-event";
import { GET } from "./route";

jest.mock("@/lib/muscle-mountain/live", () => ({
  readLiveSnapshot: jest.fn(),
}));
jest.mock("@/lib/muscle-mountain/enabled", () => ({
  muscleMountainEnabled: () => true,
}));

const read = jest.mocked(readLiveSnapshot);
const endpoint = "https://example.com/api/muscle-mountain/live";
const request = (headers: Record<string, string> = {}, query = "") =>
  GET(new Request(endpoint + query, { headers }));

afterEach(() => {
  jest.useRealTimers();
  read.mockReset();
});

it("shares a read, sends only clock updates for unchanged results and refreshes a changed draw", async () => {
  jest.useFakeTimers();
  const start = event({ chainTime: 100 });
  read.mockResolvedValueOnce(start);
  const [first, summary] = await Promise.all([
    request(),
    request({}, "?summary=1"),
  ]);
  expect(await first.json()).toEqual(start);
  expect(await summary.json()).toMatchObject({ count: 8, chainTime: 100 });
  expect(read).toHaveBeenCalledTimes(1);
  const headers = {
    "X-Mountain-Roster": first.headers.get("X-Mountain-Roster") ?? "",
    "If-None-Match": first.headers.get("ETag") ?? "",
  };
  const advance = async (next: typeof start) => {
    jest.advanceTimersByTime(5000);
    read.mockResolvedValueOnce(next);
    return request(headers);
  };
  const still = await advance({ ...start, chainTime: 105 });
  expect(still.status).toBe(304);
  expect(still.headers.get("X-Chain-Time")).toBe("105");
  expect(await still.text()).toBe("");
  const changed = await advance({
    ...start,
    entrants: start.entrants.map((w) => ({ ...w, status: "returned" })),
  });
  const delta = await changed.json();
  expect(delta).not.toHaveProperty("entrants");
  expect(delta).toMatchObject({
    changes: start.entrants.map(() => ["returned", 0]),
  });
  const shuffled = await advance({
    ...start,
    entrants: [...start.entrants].reverse(),
  });
  expect(await shuffled.json()).toHaveProperty("entrants.0.tokenId", "7");
});

it("rejects malformed season numbers before any reads and does not cache a failed season read", async () => {
  const invalid = await request({}, "?season=-1");
  expect(invalid.status).toBe(400);
  expect(read).not.toHaveBeenCalled();
  read
    .mockRejectedValueOnce(new RangeError("Missing season"))
    .mockResolvedValueOnce(event({ seasonId: 2 }));
  expect((await request({}, "?season=2")).status).toBe(404);
  expect((await request({}, "?season=2")).status).toBe(200);
  expect(read).toHaveBeenCalledTimes(2);
});
