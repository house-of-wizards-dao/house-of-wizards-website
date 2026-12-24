import { fireEvent, render, screen } from "@testing-library/react";
import { PROPOSED_ODDS } from "@/lib/muscle-mountain/bracket";
import { Ledges } from "./ledges";
import { LORE } from "./lore";

const renderLedges = () =>
  render(<Ledges odds={PROPOSED_ODDS} intro={LORE.ledgesIntro} />);

describe("Ledges", () => {
  it("shows every ledge with all three fates", () => {
    renderLedges();
    const ledges = screen.getAllByRole("listitem");
    expect(ledges).toHaveLength(5);
    expect(ledges[0]).toHaveTextContent("Final");
    expect(ledges[0]).toHaveTextContent("30%");
    expect(ledges[0]).toHaveTextContent("20%");
    expect(ledges[0]).toHaveTextContent("50%");
    expect(ledges[4]).toHaveTextContent("Earlier rounds");
  });

  it("uses the scheduled odds for both the comparison and each labeled outcome", () => {
    render(
      <Ledges
        scheduled
        intro={LORE.ledgesIntro}
        odds={{ ...PROPOSED_ODDS, death: [2925, 2000, 1500, 1000, 625] }}
      />,
    );
    expect(screen.getByText(/Lose in the early rounds/)).toHaveTextContent(
      "6.25% chance of burning. Lose the final and it’s 29.25%.",
    );
    const final = screen.getAllByRole("listitem")[0];
    expect(final).toHaveTextContent("29.25% Burned");
    expect(final).toHaveTextContent("20% Prison");
    expect(final).toHaveTextContent("50.75% Walk free");
    expect(screen.getByText(/Fixed at scheduling/)).toBeVisible();
  });

  it("explains the one-fight play-in and the full round that follows it", () => {
    renderLedges();
    fireEvent.click(screen.getByRole("radio", { name: "33" }));
    expect(screen.getByText("33 Warriors enter")).toBeInTheDocument();
    expect(screen.getByText("2.95")).toBeVisible();
    expect(screen.getByText("2.15")).toBeVisible();
    expect(
      screen.getByText(
        /Two Warriors face off in a play-in\. 31 Warriors get byes\. The winner fights again on opening night\. The round of 32/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/15 minutes after the last play-in settles/),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("radio", { name: "48" }));
    expect(
      screen.getByText(
        /32 Warriors compete in 16 play-ins\. 16 Warriors get byes/,
      ),
    ).toBeInTheDocument();
  });

  it("works out the losses for the picked field size", () => {
    renderLedges();
    expect(screen.getByText("1,000 Warriors enter")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "1,000" })).toBeChecked();
    expect(screen.getByText("51.3")).toBeVisible();
    fireEvent.click(screen.getByRole("radio", { name: "32" }));
    expect(screen.getByRole("radio", { name: "32" })).toBeChecked();
    expect(screen.getByText("2.9")).toBeVisible();
    expect(screen.getByText("2.1")).toBeVisible();
    expect(screen.getByText("26")).toBeVisible();
    expect(screen.getByText("32 Warriors enter")).toBeInTheDocument();
    expect(screen.getByText(/No byes/)).toBeVisible();
    expect(screen.queryByText(/15 minutes after/)).toBeNull();
    expect(screen.getByText("champion")).toBeInTheDocument();
  });
});
