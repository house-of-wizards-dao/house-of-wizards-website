import { fireEvent, render, screen, within } from "@testing-library/react";
import { readWatched, replayScope, startReplay } from "./replay-progress";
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
  expect(signatureFor("10")).toMatchObject({
    part: "weapon",
    name: "Katana",
    companion: "Robo Dog",
  });
  expect(signatureFor("99999")).toBeUndefined();
  if (final?.kind !== "fought") throw new Error("missing final");
  const beats = fightScript(
    {
      ...final,
      first: { ...final.first, tokenId: "10", signature: signatureFor("10") },
    },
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

it("counts a lone play-in separately from byes on the opening ledge", () => {
  const field = event({ entrants: finished.entrants.slice(0, 5), byes: 3 });
  render(<EventView {...props} event={field} view={{ results: false }} />);
  const ledges = screen.getByRole("region", { name: "The ledges" });
  expect(ledges).toHaveTextContent("1 fight · 3 byes");
});

it("shows the opening break only for play-ins and follows the chain for the full round", () => {
  const field = event({ entrants: finished.entrants.slice(0, 6), byes: 2 });
  const show = (snapshot: typeof field) => (
    <EventView {...props} event={snapshot} view={{ results: false }} />
  );
  const { rerender } = render(show(field));
  expect(screen.getAllByText("Opening play-ins")[0]).toBeVisible();
  expect(screen.getByText(/All 4 survivors.*15 minutes/)).toBeVisible();
  rerender(show({ ...field, round: 2, roundWords: ["11"], nextRoundAt: 301 }));
  expect(screen.getByText(/The play-ins are over/)).toBeVisible();
  expect(screen.getByText(/Round 2 of 3 starts in 00:05:00/)).toBeVisible();
  rerender(
    show({ ...field, round: 3, roundWords: ["11", "22"], nextRoundAt: 172801 }),
  );
  expect(screen.queryByText("Opening Bloodbath")).toBeNull();
});

it("saves the farewell for the roll and links both records without revealing the final", () => {
  const e = event({
    ...finished,
    odds: {
      death: [10000, 10000, 10000, 10000, 10000],
      prison: [0, 0, 0, 0, 0],
    },
    entrants: finished.entrants.map((w) => ({
      ...w,
      signature: { part: "weapon", name: "Sword of Babylon" },
    })),
  });
  const match = liveBracket(e)?.rounds[0].matches[0];
  if (match?.kind !== "fought") throw new Error("missing fight");
  render(
    <EventView
      {...props}
      event={e}
      view={{ results: false, replay: "1-0", archived: true }}
    />,
  );
  expect(screen.queryByText("View tribute")).toBeNull();
  fireEvent.click(screen.getByText("Skip to end"));
  expect(
    screen.getByText(/The titan carved the Sword of Babylon/),
  ).toBeVisible();
  expect(screen.getByText("View tribute")).toHaveAttribute(
    "href",
    "?season=1&archive=1&warrior=" + match.loser.tokenId,
  );
  expect(screen.getByText("Download memorial poster")).toBeEnabled();
  expect(screen.getByText(match.winner.name + " · Record")).toHaveAttribute(
    "href",
    "?season=1&archive=1&warrior=" + match.winner.tokenId,
  );
  expect(screen.queryByText(/champion/i)).toBeNull();
});

it("crowns the actual winner with the full victory list only after the last roll", () => {
  if (final?.kind !== "fought") throw new Error("missing final");
  render(<EventView {...props} view={{ results: false, replay: "3-0" }} />);
  fireEvent.click(screen.getByText("Skip to end"));
  const crown = screen.getByRole("region", { name: "Coronation" });
  expect(crown).toHaveTextContent(final.winner.name);
  expect(crown).toHaveTextContent("8 Warriors");
  expect(within(crown).getAllByRole("listitem")).toHaveLength(3);
  expect(within(crown).getByText("Download champion poster")).toBeEnabled();
  fireEvent.click(screen.getByText("Watch again"));
  expect(screen.queryByRole("region", { name: "Coronation" })).toBeNull();
});

it("recognizes a registered Warrior before the draw and restores a spoiler-free URL", () => {
  const e = event({
    status: "signup",
    seedWord: null,
    round: 0,
    signupEnd: 1000,
  });
  render(
    <EventView {...props} event={e} view={{ results: false, warrior: "0" }} />,
  );
  expect(screen.getByText("Entered · Waiting for the draw")).toBeVisible();
  expect(
    screen.getByText(/The owner can withdraw this Warrior before/),
  ).toBeVisible();
  expect(screen.queryByText("Share entry")).not.toBeInTheDocument();
  expect(screen.queryByText(/No climb/)).toBeNull();
  fireEvent.click(screen.getByLabelText("Close"));
  expect(window.location.search).toBe("?season=1");
});

it("credits only the requested personal replay when the roll lands", () => {
  const scope = replayScope(finished);
  const key = scope + ":player";
  const href = "?season=1&fight=1-0";
  startReplay(scope, "player", href);
  render(<EventView {...props} view={{ results: false, replay: "1-0" }} />);
  expect(readWatched(key).size).toBe(0);
  fireEvent.click(screen.getByText("Skip to end"));
  expect([...readWatched(key)]).toEqual([href]);
  expect(readWatched(scope + ":other").size).toBe(0);
});

it("rotates actual gear, keeps titles intact and recognizes same-wallet rivals", () => {
  if (final?.kind !== "fought") throw new Error("missing final");
  const fighter = {
    ...final.first,
    name: "The Green Knight",
    tokenId: "10",
    signature: signatureFor("10"),
  };
  const entrances = Array.from(
    { length: 9 },
    (_, index) =>
      fightScript({ ...final, first: fighter }, LORE.fight, LORE.fates, {
        round: index + 1,
      })[1].line,
  );
  expect(entrances[0]).toContain("The Green Knight raises");
  expect(entrances).toEqual(
    expect.arrayContaining([
      expect.stringContaining(fighter.signature?.rune ?? "missing"),
      expect.stringContaining(fighter.signature?.shield ?? "missing"),
    ]),
  );
  const previous = liveBracket(finished)?.rounds[1];
  const story = fightScript(
    {
      ...final,
      first: fighter,
      second: {
        ...final.second,
        tokenId: "77",
        name: "The Emissary",
        imageUrl: "",
      },
    },
    LORE.fight,
    LORE.fates,
    { round: 3, previous },
  );
  expect(story[3].line).toMatch(/Same wallet/);
});
