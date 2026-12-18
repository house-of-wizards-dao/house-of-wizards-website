import { fireEvent, render, screen, within } from "@testing-library/react";
import { PROPOSED_ODDS } from "@/lib/muscle-mountain/bracket";
import { liveBracket } from "@/lib/muscle-mountain/live-bracket";
import type { LiveEntrant, LiveEvent } from "@/lib/muscle-mountain/live-types";
import { MyWarriors } from "./my-warriors";

const MINE = "0x00000000000000000000000000000000000000AA";
const THEIRS = "0x00000000000000000000000000000000000000bb";

const entrants: LiveEntrant[] = Array.from({ length: 8 }, (_, index) => ({
  tokenId: String(index),
  name: `Warrior ${index}`,
  imageUrl: "",
  owner: index < 2 ? MINE.toLowerCase() : THEIRS,
  status: "entered",
  roundOut: 0,
}));

const event = (overrides: Partial<LiveEvent>): LiveEvent => ({
  status: "running",
  source: "local",
  chainTime: 0,
  seasonId: 1,
  signupStart: 0,
  signupEnd: 0,
  nextRoundAt: 3600,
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
  entrants,
  seedWord: "7",
  roundWords: [],
  ...overrides,
});

const show = (e: LiveEvent, address: string | null, onWatch = jest.fn()) =>
  render(
    <MyWarriors
      event={e}
      bracket={liveBracket(e)}
      chainNow={0}
      address={address}
      onConnect={jest.fn()}
      onWatch={onWatch}
      onSelect={jest.fn()}
    />,
  );

beforeEach(() => window.localStorage.clear());

it("asks a visitor without a wallet to connect", () => {
  const onConnect = jest.fn();
  render(
    <MyWarriors
      event={event({})}
      bracket={null}
      chainNow={0}
      address={null}
      onConnect={onConnect}
      onWatch={jest.fn()}
      onSelect={jest.fn()}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Connect wallet" }));
  expect(onConnect).toHaveBeenCalled();
});

it("shows only the wallet's own Warriors with their next fight", () => {
  show(event({}), MINE);
  const panel = screen.getByRole("region", { name: "My Warriors" });
  const rows = within(panel).getAllByRole("listitem");
  expect(rows).toHaveLength(2);
  expect(panel).not.toHaveTextContent("Warrior 5 #5");
  expect(rows[0]).toHaveTextContent("Quarterfinals vs");
  expect(rows[0]).toHaveTextContent("Fights in 01:00:00.");
  expect(rows[0]).toHaveTextContent("If they lose:");
});

it("tells a wallet with no entrants so", () => {
  show(event({}), "0x00000000000000000000000000000000000000cc");
  expect(
    screen.getByText("None of this wallet's Warriors are on the mountain."),
  ).toBeInTheDocument();
});

it("recaps fights settled since the last visit and replays them", () => {
  const before = event({});
  const { unmount } = show(before, MINE);
  // First visit records what is known and recaps nothing.
  expect(screen.queryByText("While you were away")).not.toBeInTheDocument();
  unmount();

  const onWatch = jest.fn();
  show(event({ round: 2, roundWords: ["11"] }), MINE, onWatch);
  const recap = screen.getByText("While you were away").parentElement;
  if (!recap) throw new Error("no recap");
  expect(within(recap).getAllByRole("listitem")).toHaveLength(2);
  fireEvent.click(within(recap).getAllByRole("button", { name: "Watch" })[0]);
  expect(onWatch).toHaveBeenCalledWith(expect.objectContaining({ round: 1 }));
  fireEvent.click(within(recap).getByRole("button", { name: "Got it" }));
  expect(screen.queryByText("While you were away")).not.toBeInTheDocument();
});
