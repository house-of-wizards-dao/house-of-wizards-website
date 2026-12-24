import { fireEvent, render, screen, within } from "@testing-library/react";
import { PROPOSED_ODDS } from "@/lib/muscle-mountain/bracket";
import { liveBracket } from "@/lib/muscle-mountain/live-bracket";
import type { LiveEntrant, LiveEvent } from "@/lib/muscle-mountain/live-types";
import { LORE } from "../lore";
import { tapeFor, upNext } from "./tale-of-the-tape";
import { UpNext } from "./up-next";

const lines = LORE.fight.tape;

const entrants = (owners: (index: number) => string): LiveEntrant[] =>
  Array.from({ length: 8 }, (_, index) => ({
    tokenId: String(index),
    name: `Warrior ${index}`,
    imageUrl: "",
    owner: owners(index),
    status: "entered",
    roundOut: 0,
  }));

// Every Warrior has its own wallet unless a test says otherwise.
const solo = (index: number) => `0x${String(index).padStart(40, "0")}`;

const event = (overrides: Partial<LiveEvent>): LiveEvent => ({
  status: "running",
  source: "local",
  contract: {
    chainId: 31337,
    mountain: "0x00000000000000000000000000000000000000f1",
    warriors: "0x00000000000000000000000000000000000000f2",
  },
  chainTime: 0,
  seasonId: 1,
  signupStart: 0,
  signupEnd: 0,
  nextRoundAt: 7200,
  minEntrants: 2,
  odds: PROPOSED_ODDS,
  round: 1,
  totalRounds: 3,
  bracketSize: 8,
  byes: 0,
  cursor: 0,
  randomnessReady: false,
  fallen: 0,
  imprisoned: 0,
  entrants: entrants(solo),
  seedWord: "7",
  roundWords: [],
  ...overrides,
});

const nextOf = (e: LiveEvent) => {
  const bracket = liveBracket(e);
  if (!bracket) throw new Error("no bracket");
  return upNext(e, bracket);
};

describe("tapeFor", () => {
  it("gives a Warrior the same stats every time, within range", () => {
    for (const id of ["1", "42", "15999"]) {
      const tape = tapeFor(id, lines);
      expect(tapeFor(id, lines)).toEqual(tape);
      expect(tape.benchPress).toBeGreaterThanOrEqual(150);
      expect(tape.benchPress).toBeLessThanOrEqual(1000);
      expect(tape.legDay).toBeLessThanOrEqual(100);
      expect(tape.aura).toBeGreaterThanOrEqual(1);
      expect(tape.aura).toBeLessThanOrEqual(10);
      expect(lines.battleCries).toContain(tape.battleCry);
      expect(lines.proteins).toContain(tape.protein);
    }
  });
});

describe("upNext", () => {
  it("is empty outside a running event", () => {
    expect(
      nextOf(event({ status: "finished", roundWords: ["1", "2", "3"] })),
    ).toBeNull();
  });

  it("lists the next round's fights and its start time", () => {
    const next = nextOf(event({ round: 2, roundWords: ["11"] }));
    expect(next?.name).toBe("Semifinals");
    expect(next?.fights).toHaveLength(2);
    expect(next?.startsAt).toBe(7200);
  });

  it("only lists fights still to settle while a round is underway", () => {
    const next = nextOf(
      event({ randomnessReady: true, cursor: 3, roundWords: ["11"] }),
    );
    expect(next?.startsAt).toBeNull();
    expect(next?.fights.map((f) => f.index)).toEqual([3]);
  });

  it("rotates rival holders ahead of same-wallet fights", () => {
    const plain = nextOf(event({}));
    if (!plain) throw new Error("no fights");
    // Hand one fight that isn't already the main event to a single wallet.
    const target = plain.fights.find((f) => f !== plain.mainEvent);
    if (!target) throw new Error("only one fight");
    const shared = new Set([target.first.tokenId, target.second.tokenId]);
    const next = nextOf(
      event({
        entrants: entrants((i) => (shared.has(String(i)) ? "0xsame" : solo(i))),
      }),
    );
    expect(next?.mainEvent.index).not.toBe(target.index);
    expect(next?.mainEvent.civilWar).toBe(false);
  });
});

it("shows the main event's tape and swaps to any fight on the card", () => {
  const e = event({});
  const bracket = liveBracket(e);
  if (!bracket) throw new Error("no bracket");
  render(
    <UpNext
      event={e}
      bracket={bracket}
      chainNow={0}
      lines={lines}
      onSelect={jest.fn()}
    />,
  );
  const section = screen.getByRole("region", { name: /Up next/ });
  expect(section).toHaveTextContent("Up next: Quarterfinals");
  expect(section).toHaveTextContent("Starts in 02:00:00.");
  expect(section).toHaveTextContent("Main event");
  expect(section).toHaveTextContent(lines.disclaimer);

  const others = within(section)
    .getAllByRole("button", { name: / versus / })
    .filter((button) => button.getAttribute("aria-pressed") === "false");
  fireEvent.click(others[0]);
  expect(others[0]).toHaveAttribute("aria-pressed", "true");
  const tape = within(section).getByRole("article");
  expect(tape).toHaveTextContent("Tale of the Tape");
  expect(tape).toHaveTextContent("Bench press");
});
