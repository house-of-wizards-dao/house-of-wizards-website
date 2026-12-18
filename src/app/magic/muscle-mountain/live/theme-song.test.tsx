import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeSong } from "./theme-song";

let play: jest.SpyInstance;
let pause: jest.SpyInstance;

beforeEach(() => {
  window.localStorage.clear();
  play = jest
    .spyOn(HTMLMediaElement.prototype, "play")
    .mockRejectedValue(new Error("autoplay blocked"));
  pause = jest.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation();
});
afterEach(() => jest.restoreAllMocks());

it("tries to play, then retries on the visitor's first interaction", async () => {
  render(<ThemeSong />);
  expect(play).toHaveBeenCalledTimes(1);
  await act(async () => {}); // let the blocked attempt settle
  fireEvent.keyDown(window, { key: "a" });
  expect(play).toHaveBeenCalledTimes(2);
  fireEvent.keyDown(window, { key: "b" });
  expect(play).toHaveBeenCalledTimes(2);
});

it("mutes, remembers it, and stays quiet next visit", () => {
  const { unmount } = render(<ThemeSong />);
  fireEvent.click(screen.getByRole("button", { name: /Music on/ }));
  expect(pause).toHaveBeenCalled();
  expect(screen.getByRole("button", { name: /Music off/ })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  unmount();
  play.mockClear();
  render(<ThemeSong />);
  expect(play).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: /Music off/ })).toBeInTheDocument();
});
