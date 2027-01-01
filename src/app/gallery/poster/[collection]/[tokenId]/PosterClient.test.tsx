import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { frwcAddresses } from "@/config/addresses";
import { renderCharacterPoster } from "@/components/gallery/poster/render-poster";
import { PosterClient } from "./PosterClient";

const replace = jest.fn();
const refresh = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh }),
}));

jest.mock("@/components/gallery/poster/render-poster", () => ({
  renderCharacterPoster: jest.fn(),
}));

const posterData = {
  collection: "wizards" as const,
  tokenId: "0",
  labels: [{ partKey: "head", text: "Illuminatus" }],
  companionIds: ["1", "2", "3"],
};

beforeEach(() => {
  replace.mockReset();
  refresh.mockReset();
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: {
      load: jest.fn().mockResolvedValue([]),
      ready: Promise.resolve(),
    },
  });
  URL.createObjectURL = jest.fn(() => "blob:poster");
  URL.revokeObjectURL = jest.fn();
  jest
    .mocked(renderCharacterPoster)
    .mockResolvedValue(new Blob(["poster"], { type: "image/png" }));
  Object.assign(navigator, {
    clipboard: { writeText: jest.fn().mockResolvedValue(undefined) },
  });
});

const renderReadyPoster = async () => {
  render(<PosterClient data={posterData} fontFamily="Pixelify Sans" />);
  expect(
    await screen.findByRole("img", { name: "wizards 0 poster" }),
  ).toBeInTheDocument();
};

it("keeps the download link after the poster is drawn", async () => {
  await renderReadyPoster();

  expect(screen.getByRole("link", { name: "Download poster" })).toHaveAttribute(
    "download",
    "wizards-0-poster.png",
  );
});

it("copies the rewritten poster URL including companions", async () => {
  await renderReadyPoster();
  await waitFor(() => {
    expect(replace).toHaveBeenCalledWith(
      "/gallery/poster/wizards/0?companions=1,2,3",
      { scroll: false },
    );
  });

  await userEvent.click(screen.getByRole("button", { name: "Copy link" }));

  expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
    "http://localhost/gallery/poster/wizards/0?companions=1,2,3",
  );
});

it("shuffles by clearing the companions query so the page can fill again", async () => {
  await renderReadyPoster();

  await userEvent.click(screen.getByRole("button", { name: "Shuffle" }));

  expect(replace).toHaveBeenCalledWith("/gallery/poster/wizards/0", {
    scroll: false,
  });
  expect(refresh).toHaveBeenCalled();
});

it("links back to the character page", async () => {
  await renderReadyPoster();

  expect(
    screen.getByRole("link", { name: "Back to character" }),
  ).toHaveAttribute("href", `/characters/${frwcAddresses.wizards}/0`);
});
