import { act, fireEvent, render, screen } from "@testing-library/react";
import { BracketPreview } from "./bracket-preview";
import { PROPOSED_ODDS } from "@/lib/muscle-mountain/bracket";
import { firstDraw, previewRounds } from "./preview";

const warriors = Array.from({ length: 16 }, (_, index) => ({
  tokenId: String(index),
  name: `Warrior ${index}`,
  imageUrl: `https://portal.forgottenrunes.com/api/warriors/img/${index}.png`,
}));
const rounds = previewRounds(warriors, PROPOSED_ODDS, firstDraw);
const show = () =>
  render(<BracketPreview warriors={warriors} odds={PROPOSED_ODDS} />);
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const step = () =>
  act(() => {
    jest.advanceTimersToNextTimer();
  });
const originalFetch = global.fetch;

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  global.fetch = originalFetch;
  jest.useRealTimers();
});

it("reveals one fight at a time and lets a spectator follow their pick’s opponent", () => {
  show();
  expect(screen.getAllByText(/waiting to fight/)).toHaveLength(16);
  const { loser, winner } = rounds[0].fights[0];
  press(`Root for ${loser.name} #${loser.tokenId}`);
  press("Let Them Fight!");
  expect(screen.getByRole("status")).toHaveTextContent("Fight 1 of 8");
  expect(screen.queryByRole("button", { name: /Follow/ })).toBeNull();
  press("Pause");
  act(() => {
    jest.advanceTimersByTime(60000);
  });
  expect(screen.getByRole("status")).toHaveTextContent("Fight 1 of 8");
  press("Resume");
  step();
  press(`Follow ${winner.name}`);
  expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(2);
  expect(screen.getByText("Rooting for")).toBeVisible();
  step();
  expect(screen.getByRole("status")).toHaveTextContent("Fight 2 of 8");
});

it("stops for each recap, crowns the champion and resets without leaving a timer", () => {
  show();
  for (const [label, summary] of [
    ["Let Them Fight!", "Eight remain"],
    ["Onward to the Quarterfinals", "Four remain"],
    ["Into the Semifinals", "Two remain"],
    ["Crown the King", "King of Muscle Mountain"],
  ]) {
    press(label);
    expect(screen.getByText("Simulation")).toBeVisible();
    press("Skip round");
    act(() => {
      jest.advanceTimersByTime(60000);
    });
    expect(screen.getByRole("status")).toHaveTextContent(summary);
    expect(screen.getByText("Simulation")).toBeVisible();
  }
  expect(screen.getByRole("status")).toHaveTextContent(
    rounds[3].fights[0].winner.name,
  );
  expect(screen.getByRole("button", { name: /, champion$/ })).toBeVisible();
  press("Climb again");
  expect(screen.queryByRole("button", { name: /, champion$/ })).toBeNull();
  expect(screen.getAllByText(/waiting to fight/)).toHaveLength(16);
});

it("auto-plays every fight and waits at the summit", () => {
  show();
  press("Auto-play");
  for (const round of rounds) {
    if (round.start) step();
    for (const fight of round.fights) {
      expect(screen.getByRole("status")).toHaveTextContent(
        fight.first.name + " vs. " + fight.second.name,
      );
      step();
      step();
    }
  }
  expect(screen.getByRole("status")).toHaveTextContent(
    "King of Muscle Mountain",
  );
  expect(screen.queryByText("Stop auto-play")).toBeNull();
});

it("checks IDs, picks existing Warriors without duplicates, and adds a new one", async () => {
  show();
  const lookup = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => [{ tokenId: "15999", name: "Sir Lift-a-lot" }],
  });
  global.fetch = lookup;
  const add = (value: string) => {
    fireEvent.change(screen.getByLabelText("Warrior ID"), {
      target: { value },
    });
    press("Preview my Warrior");
  };
  add("16000");
  expect(screen.getByRole("alert")).toHaveTextContent("0 to 15,999");
  add("#0");
  expect(screen.getByRole("button", { pressed: true })).toHaveAccessibleName(
    "Root for Warrior 0 #0",
  );
  expect(lookup).not.toHaveBeenCalled();
  add("15999");
  expect(await screen.findByText("Sir Lift-a-lot #15999")).toBeVisible();
  expect(lookup).toHaveBeenCalledWith("/api/muscle-mountain/preview?id=15999");
  expect(screen.getAllByRole("button", { name: /Root for/ })).toHaveLength(16);
});

it("redraws the field during auto-play and can recover from a failed lookup", async () => {
  show();
  global.fetch = jest
    .fn()
    .mockResolvedValueOnce({ ok: false })
    .mockResolvedValueOnce({
      ok: true,
      json: async () =>
        warriors.map((w, i) => ({
          ...w,
          name: "Challenger " + i,
          tokenId: String(100 + i),
        })),
    });
  press("Auto-play");
  press("Summon New Challengers");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Try summoning again",
  );
  press("Summon New Challengers");
  expect(
    await screen.findByRole("button", { name: "Root for Challenger 0 #100" }),
  ).toBeVisible();
  act(() => {
    jest.advanceTimersByTime(60000);
  });
  expect(screen.getByRole("status")).toHaveTextContent("The draw");
  expect(screen.queryByRole("alert")).toBeNull();
});
