import { fireEvent, render, screen, within } from "@testing-library/react";
import { event } from "@/lib/muscle-mountain/test-event";
import { signatureFor } from "@/lib/muscle-mountain/signatures";
import { liveBracket } from "@/lib/muscle-mountain/live-bracket";
import { LORE } from "../lore";
import { EventView } from "./live-view";
import { fightScript } from "./fight-script";

jest.mock("./my-warriors-entry", () => ({ MyWarriorsEntry: () => null }));
jest.mock("./theme-song", () => ({ ThemeSong: () => null }));

const finished = event({
  round: 3,
  status: "finished",
  roundWords: ["11", "22", "33"],
});
const props = {
  event: finished,
  chainNow: 1,
  fates: LORE.fates,
  fight: LORE.fight,
  memorial: LORE.memorial,
  onChanged: jest.fn(),
};
const final = liveBracket(finished)?.rounds.at(-1)?.matches[0];

it("gives both corners a walkout and uses actual catalog traits", () => {
  expect(signatureFor("10")).toEqual({
    part: "weapon",
    name: "Katana",
    companion: "Robo Dog",
  });
  expect(signatureFor("99999")).toBeUndefined();
  if (final?.kind !== "fought") throw new Error("missing final");
  const beats = fightScript(
    { ...final, first: { ...final.first, signature: signatureFor("10") } },
    LORE.fight,
    LORE.fates,
  );
  expect(beats[1]).toMatchObject({
    corner: "first",
    line: expect.stringMatching(/Katana.*Robo Dog/),
  });
  expect(beats[2]).toMatchObject({ corner: "second" });
});

it("keeps the winner out of the final invitation and shared replay", () => {
  const { rerender } = render(
    <EventView {...props} view={{ results: false }} />,
  );
  expect(screen.getByRole("link", { name: "Watch the final" })).toHaveAttribute(
    "href",
    "?season=1&fight=3-0",
  );
  expect(screen.queryByText(/Warrior \d/)).toBeNull();
  rerender(<EventView {...props} view={{ results: false, replay: "3-0" }} />);
  expect(screen.getByText(/Fight Night: Final/)).toBeVisible();
  expect(screen.queryByText(/champion/i)).toBeNull();
  expect(screen.queryByText("My Warriors")).toBeNull();
  expect(
    screen.getByRole("link", { name: "Show results and claims" }),
  ).toHaveAttribute("href", "?season=1&results=1");
  fireEvent.click(screen.getByRole("button", { name: "Skip to end" }));
  expect(
    screen.getByRole("button", { name: "Watch again" }),
  ).toBeInTheDocument();
});

it("opens a public record and follows the opponent without a wallet", () => {
  if (final?.kind !== "fought") throw new Error("missing final");
  const view = { results: false, warrior: final.loser.tokenId };
  const { unmount } = render(<EventView {...props} view={view} />);
  const record = within(screen.getByRole("complementary"));
  expect(
    record.getAllByRole("link", { name: "Watch fight" }).at(-1),
  ).toHaveAttribute("href", "?season=1&fight=3-0");
  fireEvent.click(
    record.getAllByRole("button", { name: "Follow opponent" }).at(-1) ??
      document.body,
  );
  unmount();
  render(<EventView {...props} view={{ results: true }} />);
  expect(screen.getByRole("region", { name: "Following" })).toHaveTextContent(
    final.winner.name,
  );
});

it("preserves archive links and makes every name a record", () => {
  if (final?.kind !== "fought") throw new Error("missing final");
  render(<EventView {...props} view={{ results: true, archived: true }} />);
  const roll = within(
    screen.getByRole("region", { name: "Hall of Champions" }),
  );
  expect(roll.getAllByRole("listitem")).toHaveLength(finished.entrants.length);
  expect(
    screen.getByRole("link", { name: "Check live claims" }),
  ).toHaveAttribute("href", "?season=1&results=1");
  fireEvent.click(
    roll.getByRole("button", { name: new RegExp(final.loser.name) }),
  );
  const record = within(screen.getByRole("complementary"));
  expect(record.getByText("Defeated by the eventual champion")).toBeVisible();
  expect(
    record.getAllByRole("link", { name: "Watch fight" }).at(-1),
  ).toHaveAttribute("href", "?season=1&archive=1&fight=3-0");
  fireEvent.click(record.getByRole("button", { name: "Close" }));
  fireEvent.click(roll.getByRole("button", { name: "See the winning run" }));
  expect(
    within(screen.getByRole("complementary")).getAllByRole("link", {
      name: "Watch fight",
    }),
  ).toHaveLength(3);
});

it("shows the opening break only for play-ins and follows the chain for the full round", () => {
  const field = event({ entrants: finished.entrants.slice(0, 6), byes: 2 });
  const show = (snapshot: typeof field) => (
    <EventView {...props} event={snapshot} view={{ results: false }} />
  );
  const { rerender } = render(show(field));
  expect(screen.getByText("Opening play-ins")).toBeVisible();
  expect(screen.getByText(/All 4 survivors.*15 minutes/)).toBeVisible();
  rerender(show({ ...field, round: 2, roundWords: ["11"], nextRoundAt: 301 }));
  expect(screen.getByText(/The play-ins are over/)).toBeVisible();
  expect(screen.getByText(/Round 2 of 3 starts in 00:05:00/)).toBeVisible();
  rerender(
    show({ ...field, round: 3, roundWords: ["11", "22"], nextRoundAt: 172801 }),
  );
  expect(screen.queryByText("Opening Bloodbath")).toBeNull();
});
