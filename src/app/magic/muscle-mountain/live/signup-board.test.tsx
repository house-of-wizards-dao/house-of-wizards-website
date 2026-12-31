import { fireEvent, render, screen, within } from "@testing-library/react";
import { entrants as field, event } from "@/lib/muscle-mountain/test-event";
import type { LiveEntrant } from "@/lib/muscle-mountain/live-types";
import { LORE } from "../lore";
import { EventView } from "./live-view";
import { SignupBoard } from "./signup-board";

jest.mock("./my-warriors-entry", () => ({ MyWarriorsEntry: () => null }));

const WHALE = "0x1111000000000000000000000000000000001111";
const SOLO = "0x2222000000000000000000000000000000002222";
const entrant = (id: number, owner: string): LiveEntrant => ({
  ...field[0],
  tokenId: String(id),
  name: `Warrior ${id}`,
  owner,
});
const three = [entrant(1, WHALE), entrant(2, WHALE), entrant(3, SOLO)];
const items = () =>
  screen.getAllByRole("listitem").map((item) => item.textContent);

it("lists every Warrior newest first with its wallet", () => {
  const onSelect = jest.fn();
  render(<SignupBoard entrants={three} onSelect={onSelect} />);
  expect(screen.getByText("3 Warriors from 2 wallets")).toBeInTheDocument();
  expect(items()[0]).toMatch(/Warrior 3.*0x2222…2222$/);
  expect(items()[1]).toMatch(/Warrior 2.*0x1111…11112 Warriors$/);
  fireEvent.click(screen.getByRole("button", { name: /Warrior 3/ }));
  expect(onSelect).toHaveBeenCalledWith("3");
});

it("ranks wallets by Warriors sent and opens one", () => {
  const { rerender } = render(
    <SignupBoard entrants={three} onSelect={jest.fn()} />,
  );
  fireEvent.click(screen.getByRole("button", { name: "By wallet" }));
  expect(items()[0]).toMatch(/^0x1111…1111\s*2 Warriors/);
  expect(items()[1]).toMatch(/^0x2222…2222\s*1 Warrior/);

  fireEvent.click(
    within(screen.getAllByRole("listitem")[0]).getByRole("button"),
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    `2 Warriors from ${WHALE}`,
  );
  expect(items()).toHaveLength(2);
  expect(screen.getByRole("heading")).toHaveFocus();

  // The wallet withdraws everything: back to the wallet list.
  rerender(<SignupBoard entrants={[three[2]]} onSelect={jest.fn()} />);
  expect(screen.queryByRole("status")).toBeNull();
  expect(items()).toHaveLength(1);
});

it("pages through a large field", () => {
  const many = Array.from({ length: 60 }, (_, id) => entrant(id, WHALE));
  render(<SignupBoard entrants={many} onSelect={jest.fn()} />);
  expect(items()).toHaveLength(48);
  fireEvent.click(screen.getByRole("button", { name: "Show more (12 left)" }));
  expect(items()).toHaveLength(60);
  expect(screen.queryByRole("button", { name: /Show more/ })).toBeNull();
});

it.each([
  ["signup", true],
  ["seeding", true],
  ["running", false],
] as const)("on the live page while %s: %s", (status, visible) => {
  render(
    <EventView
      view={{ results: false }}
      event={event(status === "running" ? {} : { status, seedWord: null })}
      chainNow={1}
      fates={LORE.fates}
      fight={LORE.fight}
      memorial={LORE.memorial}
      onChanged={jest.fn()}
    />,
  );
  expect(
    screen.queryByRole("heading", { name: "Who’s on the mountain" }) !== null,
  ).toBe(visible);
});
