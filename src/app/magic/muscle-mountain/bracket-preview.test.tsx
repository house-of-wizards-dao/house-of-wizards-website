import { fireEvent, render, screen, within } from "@testing-library/react";
import { BracketPreview } from "./bracket-preview";
import { PROPOSED_ODDS } from "@/lib/muscle-mountain/bracket";
import { LORE } from "./lore";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";

const warriors: MountainWarrior[] = Array.from({ length: 16 }, (_, index) => ({
  tokenId: String(index),
  name: `Warrior ${index}`,
  imageUrl: `https://portal.forgottenrunes.com/api/warriors/img/${index}.png`,
}));

it("climbs a preview season ledge by ledge until a champion is crowned", () => {
  render(
    <BracketPreview
      warriors={warriors}
      odds={PROPOSED_ODDS}
      fates={LORE.fates}
    />,
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "The bracket is drawn. No fights yet.",
  );
  const base = screen.getByRole("region", { name: "Round of 16" });
  expect(within(base).getAllByText(/waiting to fight/)).toHaveLength(16);
  for (const ledge of ["Quarterfinals", "Semifinals", "Final"])
    expect(screen.getByRole("region", { name: ledge })).toBeInTheDocument();
  expect(screen.getByText("The summit awaits")).toBeInTheDocument();

  for (const [round, fights] of [
    ["Round of 16", 8],
    ["Quarterfinals", 4],
    ["Semifinals", 2],
  ] as const) {
    fireEvent.click(screen.getByRole("button", { name: `Fight the ${round}` }));
    expect(screen.getByRole("status")).toHaveTextContent(`${round} decided.`);
    const feed = screen.getByRole("region", { name: `${round} results` });
    expect(within(feed).getAllByRole("listitem")).toHaveLength(fights);
  }
  fireEvent.click(screen.getByRole("button", { name: "Fight the Final" }));

  expect(screen.getByRole("status")).toHaveTextContent(
    /is crowned Champion of Muscle Mountain/,
  );
  const summit = screen.getByRole("region", { name: "Summit" });
  expect(
    within(summit).getByText("Champion of Muscle Mountain"),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /^Fight the/ }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText(/waiting to fight/)).not.toBeInTheDocument();
});

it("starts a fresh undrawn climb", () => {
  render(
    <BracketPreview
      warriors={warriors}
      odds={PROPOSED_ODDS}
      fates={LORE.fates}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Fight the Round of 16" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "New preview climb" }));
  expect(screen.getByRole("status")).toHaveTextContent(
    "The bracket is drawn. No fights yet.",
  );
  expect(
    screen.queryByRole("region", { name: /results$/ }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Fight the Round of 16" }),
  ).toBeInTheDocument();
});
