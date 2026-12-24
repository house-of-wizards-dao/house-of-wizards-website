import { fireEvent, render, screen, within } from "@testing-library/react";
import { PROPOSED_ODDS } from "@/lib/muscle-mountain/bracket";
import type {
  LiveEntrant,
  LiveEntrantStatus,
  LiveEvent,
} from "@/lib/muscle-mountain/live-types";
import { LORE } from "../lore";
import { Memorial } from "./memorial";

const entrant = (
  id: number,
  status: LiveEntrantStatus,
  roundOut = 0,
): LiveEntrant => ({
  tokenId: String(id),
  name: `Warrior ${id}`,
  imageUrl: "",
  owner: "0x01",
  status,
  roundOut,
});

const event = (entrants: LiveEntrant[]): LiveEvent => ({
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
  nextRoundAt: 0,
  minEntrants: 2,
  odds: PROPOSED_ODDS,
  round: 3,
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
});

it("stays hidden until someone burns or is imprisoned", () => {
  const { container } = render(
    <Memorial
      event={event([entrant(1, "entered"), entrant(2, "freed", 1)])}
      lines={LORE.memorial}
      onSelect={jest.fn()}
    />,
  );
  expect(container).toBeEmptyDOMElement();
});

it("remembers the burned, latest first, and links the imprisoned to the prison", () => {
  const onSelect = jest.fn();
  render(
    <Memorial
      event={event([
        entrant(1, "fallen", 1),
        entrant(2, "fallen", 2),
        entrant(3, "imprisoned", 1),
        entrant(4, "entered"),
      ])}
      lines={LORE.memorial}
      onSelect={onSelect}
    />,
  );
  const memorial = screen.getByRole("region", {
    name: LORE.memorial.fallenTitle,
  });
  const names = within(memorial)
    .getAllByRole("listitem")
    .map((item) => item.textContent);
  expect(names[0]).toContain("Warrior 2");
  expect(names[0]).toContain("Semifinals");
  expect(names[1]).toContain("Warrior 1");

  const cell = screen.getByRole("region", { name: LORE.memorial.prisonTitle });
  expect(within(cell).getAllByRole("listitem")).toHaveLength(1);
  expect(
    within(cell).getByRole("link", { name: LORE.memorial.prisonLink }),
  ).toHaveAttribute("href", "/magic/forgotten-prison");

  fireEvent.click(within(cell).getByRole("button"));
  expect(onSelect).toHaveBeenCalledWith("3");
});
