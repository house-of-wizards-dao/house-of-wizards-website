import { act, render, screen } from "@testing-library/react";
import { results } from "@/lib/muscle-mountain/standing";
import { liveBracket } from "@/lib/muscle-mountain/live-bracket";
import { entrants, event } from "@/lib/muscle-mountain/test-event";
import { ClaimBanner } from "./claim-banner";
import { markWatched, replayScope } from "./replay-progress";
import { fightLink, seasonLink } from "./share";

const OWNER = "0x00000000000000000000000000000000000000AA";
const mine = (status: "freed" | "returned") =>
  event({
    round: 2,
    roundWords: ["11"],
    entrants: entrants.map((w) => ({
      ...w,
      owner: w.tokenId === "0" ? w.owner : "0xbb",
      status: w.tokenId === "0" ? status : "entered",
      roundOut: w.tokenId === "0" ? 1 : 0,
    })),
  });

beforeEach(() => window.localStorage.clear());

it("reveals a claim only after its fight has been watched", () => {
  const e = mine("freed");
  const { container, rerender } = render(
    <ClaimBanner event={e} address={OWNER} />,
  );
  expect(container).toBeEmptyDOMElement();
  rerender(<ClaimBanner event={e} address={OWNER} news />);
  expect(screen.getByText(/have fought since you last looked/)).toBeVisible();
  expect(container).not.toHaveTextContent("home");

  const bracket = liveBracket(e);
  if (!bracket) throw new Error("missing bracket");
  act(() => {
    markWatched(
      replayScope(e) + ":" + OWNER.toLowerCase(),
      results(bracket, "0").map((r) =>
        fightLink(seasonLink(1), r.round, r.matchIndex),
      ),
    );
  });
  expect(
    screen.getByText("1 of your Warriors is waiting to come home."),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "Bring them home" })).toHaveAttribute(
    "href",
    "/magic/muscle-mountain/live?season=1&mine=1",
  );
  rerender(<ClaimBanner event={mine("returned")} address={OWNER} news />);
  expect(container).toBeEmptyDOMElement();
});

it("counts every refund and stays quiet for other wallets", () => {
  const e = event({ status: "aborted" });
  const { container, rerender } = render(
    <ClaimBanner event={e} address={OWNER} />,
  );
  expect(
    screen.getByText("8 of your Warriors are waiting to come home."),
  ).toBeVisible();
  rerender(<ClaimBanner event={e} address="0xcc" news />);
  expect(container).toBeEmptyDOMElement();
});
