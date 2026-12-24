import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeSong } from "./theme-song";

const ON_KEY = "muscle-mountain:theme-on";

let play: jest.SpyInstance;
let pause: jest.SpyInstance;

const audioOf = (container: HTMLElement) => {
  const audio = container.querySelector("audio");
  if (!audio) throw new Error("no audio element");
  return audio;
};

beforeEach(() => {
  window.localStorage.clear();
  play = jest
    .spyOn(HTMLMediaElement.prototype, "play")
    .mockRejectedValue(new Error("autoplay blocked"));
  pause = jest.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it("stays quiet until the visitor asks for it", async () => {
  render(<ThemeSong />);
  await act(async () => {});
  fireEvent.pointerDown(window);
  fireEvent.keyDown(window, { key: "a" });
  expect(play).not.toHaveBeenCalled();
  expect(
    screen.getByRole("button", { name: /Play the theme song/ }),
  ).toHaveAttribute("aria-pressed", "false");
});

it("plays on request, fades in, remembers it, and turns off", () => {
  jest.useFakeTimers();
  play.mockResolvedValue(undefined);
  const { container } = render(<ThemeSong />);
  const audio = audioOf(container);
  fireEvent.click(screen.getByRole("button", { name: /Play the theme song/ }));
  expect(play).toHaveBeenCalledTimes(1);
  expect(window.localStorage.getItem(ON_KEY)).toBe("1");

  fireEvent.play(audio);
  fireEvent.playing(audio);
  expect(audio.volume).toBe(0);
  act(() => jest.advanceTimersByTime(1000));
  expect(audio.volume).toBeGreaterThan(0);
  expect(audio.volume).toBeLessThan(0.35);
  act(() => jest.advanceTimersByTime(1100));
  expect(audio.volume).toBeCloseTo(0.35);

  fireEvent.click(screen.getByRole("button", { name: /Music on/ }));
  expect(pause).toHaveBeenCalled();
  expect(window.localStorage.getItem(ON_KEY)).toBe("0");
});

it("for a returning listener, starts on the first interaction", async () => {
  window.localStorage.setItem(ON_KEY, "1");
  render(<ThemeSong />);
  expect(play).toHaveBeenCalledTimes(1);
  await act(async () => {}); // let the blocked attempt settle
  fireEvent.keyDown(window, { key: "a" });
  expect(play).toHaveBeenCalledTimes(2);
  fireEvent.keyDown(window, { key: "b" });
  expect(play).toHaveBeenCalledTimes(2);
});

it("for a returning listener, the button plays rather than mutes", async () => {
  window.localStorage.setItem(ON_KEY, "1");
  render(<ThemeSong />);
  await act(async () => {});
  const button = screen.getByRole("button", { name: /Play the theme song/ });
  fireEvent.pointerDown(button);
  fireEvent.click(button);
  expect(play).toHaveBeenCalledTimes(2);
  expect(window.localStorage.getItem(ON_KEY)).toBe("1");
});

it("starts at 1:29 and loops back there, skipping the build-up", () => {
  const { container } = render(<ThemeSong />);
  const audio = audioOf(container);
  expect(audio.getAttribute("src")).toMatch(/#t=89$/);
  expect(audio.loop).toBe(false);
  fireEvent.ended(audio);
  expect(audio.currentTime).toBe(89);
  expect(play).toHaveBeenCalledTimes(1);
});
