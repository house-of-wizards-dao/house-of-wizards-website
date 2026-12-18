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

  it("works out the losses for the picked field size", () => {
    renderLedges();
    expect(screen.getByText("1,000 Warriors enter")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Warriors enter/), {
      target: { value: "0" },
    });
    expect(screen.getByText("32 Warriors enter")).toBeInTheDocument();
    expect(screen.getByText("champion")).toBeInTheDocument();
  });
});
