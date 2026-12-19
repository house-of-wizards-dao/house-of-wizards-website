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

  it("explains the one-fight play-in and the full round that follows it", () => {
    renderLedges();
    const slider = screen.getByLabelText(/Warriors enter/);
    fireEvent.change(slider, { target: { value: "1" } });
    expect(screen.getByText("33 Warriors enter")).toBeInTheDocument();
    expect(
      screen.getByText(
        /One play-in fight, 31 Warriors get byes. All 32 survivors fight in round two/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/15 minutes after the last play-in settles/),
    ).toBeVisible();
    fireEvent.change(slider, { target: { value: "2" } });
    expect(
      screen.getByText(/16 opening fights, 16 Warriors get byes/),
    ).toBeInTheDocument();
  });

  it("works out the losses for the picked field size", () => {
    renderLedges();
    expect(screen.getByText("1,000 Warriors enter")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Warriors enter/), {
      target: { value: "0" },
    });
    expect(screen.getByText("32 Warriors enter")).toBeInTheDocument();
    expect(screen.getByText(/No byes/)).toBeVisible();
    expect(screen.queryByText(/15 minutes after/)).toBeNull();
    expect(screen.getByText("champion")).toBeInTheDocument();
  });
});
