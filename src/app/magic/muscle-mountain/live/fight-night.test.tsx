import { act, fireEvent, render, screen, within } from "@testing-library/react";
import {
  buildBracket,
  fateForRoll,
  PROPOSED_ODDS,
} from "@/lib/muscle-mountain/bracket";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { LORE } from "../lore";
import { BracketTree } from "./bracket-tree";
import { FightNight } from "./fight-night";
import { beatDurationMs, fightScript, type FoughtMatch } from "./fight-script";

const warriors: MountainWarrior[] = Array.from({ length: 8 }, (_, index) => ({
  tokenId: String(index),
  name: `Warrior ${index}`,
  imageUrl: "",
}));

const bracket = buildBracket({
  entrants: warriors,
  odds: PROPOSED_ODDS,
  seedWord: 7n,
  roundWords: [11n, 22n],
});
const fought = (round: number) =>
  bracket.rounds[round - 1].matches.filter(
    (m): m is FoughtMatch => m.kind === "fought",
  );

describe("fightScript", () => {
  it("tells every fight the same way twice", () => {
    for (const match of fought(1))
      expect(fightScript(match, LORE.fight, LORE.fates)).toEqual(
        fightScript(match, LORE.fight, LORE.fates),
      );
  });

  it("ends with the real winner and lands on the loser's real fate", () => {
    for (const round of [1, 2])
      for (const match of fought(round)) {
        const beats = fightScript(match, LORE.fight, LORE.fates);
        const odds = bracket.rounds[round - 1];
        expect(beats[0].kind).toBe("intro");
        const finish = beats.at(-3);
        const land = beats.at(-1);
        expect(finish?.kind).toBe("finish");
        expect(finish?.line).toContain(match.winner.name);
        if (land?.kind !== "land") throw new Error("no landing beat");
        expect(fateForRoll(land.roll, odds)).toBe(match.fate);
        expect(land.line).toContain(match.loser.name);
      }
  });

  it("never repeats a move inside one fight", () => {
    for (const match of fought(1)) {
      const moves = fightScript(match, LORE.fight, LORE.fates)
        .filter((beat) => beat.kind === "exchange")
        .map((beat) => beat.line);
      expect(new Set(moves).size).toBe(moves.length);
    }
  });
});

describe("FightNight", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    // jsdom has no media playback; the theme song just stays quiet.
    jest
      .spyOn(HTMLMediaElement.prototype, "play")
      .mockRejectedValue(new Error("autoplay blocked"));
    jest.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation();
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const play = (ms: number) =>
    act(() => {
      jest.advanceTimersByTime(ms);
    });

  // Each beat's timer is set after the previous beat renders, so step one
  // beat at a time.
  const playFight = (match: FoughtMatch) => {
    for (const beat of fightScript(match, LORE.fight, LORE.fates))
      play(beatDurationMs(beat));
  };

  it("allows reading time for full names and longer commentary", () => {
    const hit = {
      kind: "exchange",
      attacker: "first",
      line: "A quick jab.",
    } as const;
    expect(beatDurationMs(hit)).toBeGreaterThanOrEqual(3000);
    const longer = beatDurationMs({
      ...hit,
      line: "A quick jab from Gligamesh sends Abaddon Lopper of Atlantis into the ropes.",
    });
    expect(longer).toBeGreaterThanOrEqual(4500);
    expect(
      beatDurationMs({ ...hit, line: "Gligamesh dodges the mighty axe." }),
    ).toBeLessThan(
      beatDurationMs({
        ...hit,
        line: "Gligamesh sidesteps the gargantuan double-bladed battleaxe.",
      }),
    );
  });

  it("holds an exchange for the whole reading interval and respects slower playback", () => {
    render(
      <FightNight
        rounds={bracket.rounds}
        lines={LORE.fight}
        fates={LORE.fates}
      />,
    );
    const stage = screen.getByRole("region", { name: /Fight Night/ });
    const beats = fightScript(fought(2)[0], LORE.fight, LORE.fates);
    for (const beat of beats.slice(0, 3)) play(beatDurationMs(beat));
    const hit = beats[3];
    expect(hit.kind).toBe("exchange");
    play(beatDurationMs(hit) - 1);
    expect(stage).toHaveTextContent(hit.line);
    play(1);
    expect(stage).toHaveTextContent(beats[4].line);
    fireEvent.click(within(stage).getByRole("button", { name: "×0.75" }));
    const slower = Math.floor(beatDurationMs(beats[4]) / 0.75);
    play(slower - 1);
    expect(stage).toHaveTextContent(beats[4].line);
    play(1);
    expect(stage).toHaveTextContent(beats[5].line);
  });

  it("opens when the first result arrives without interrupting a later replay", () => {
    const night = (count: number) => (
      <FightNight
        rounds={bracket.rounds.slice(0, count)}
        lines={LORE.fight}
        fates={LORE.fates}
      />
    );
    const { rerender } = render(night(0));
    expect(screen.queryByRole("region")).toBeNull();
    rerender(night(1));
    expect(screen.getByRole("region")).toHaveTextContent(
      "Fight Night: Quarterfinals",
    );
    rerender(night(2));
    expect(screen.getByRole("region")).toHaveTextContent(
      "Fight Night: Quarterfinals",
    );
  });

  it("shows opening fighters and finds a selected entrant in a large draw", () => {
    const field = buildBracket({
      entrants: Array.from({ length: 128 }, (_, i) => ({
        ...warriors[0],
        tokenId: String(i),
        name: "Name " + i,
      })),
      odds: PROPOSED_ODDS,
      seedWord: 7n,
      roundWords: [],
    });
    const ledges = (selected: string | null) => (
      <BracketTree bracket={field} selected={selected} onSelect={jest.fn()} />
    );
    const { container, rerender } = render(ledges(null));
    expect(container.querySelectorAll("[data-warrior]")).toHaveLength(8);
    const last = field.rounds[0].matches.at(-1);
    if (last?.kind !== "pending") throw new Error("expected a pending fight");
    rerender(ledges(last.second.tokenId));
    expect(
      container.querySelector('[data-warrior="' + last.second.tokenId + '"]'),
    ).toBeTruthy();
    expect(screen.getByText("Section 16 of 16")).toBeInTheDocument();
  });

  it("opens on the newest watchable round and plays it through", () => {
    render(
      <FightNight
        rounds={bracket.rounds}
        lines={LORE.fight}
        fates={LORE.fates}
      />,
    );
    const stage = screen.getByRole("region", { name: /Fight Night/ });
    expect(stage).toHaveTextContent("Fight Night: Semifinals");
    expect(stage).toHaveTextContent("Fight 1 of 2");
    const [first, second] = fought(2);
    expect(stage).toHaveTextContent(
      `${first.first.name} versus ${first.second.name}!`,
    );

    playFight(first);
    expect(stage).toHaveTextContent("Fight 2 of 2");

    playFight(second);
    expect(stage).toHaveTextContent("That's the whole Semifinals.");
  });

  it("can pause, skip and replay an older round", () => {
    render(
      <FightNight
        rounds={bracket.rounds}
        lines={LORE.fight}
        fates={LORE.fates}
      />,
    );
    const stage = screen.getByRole("region", { name: /Fight Night/ });
    fireEvent.click(within(stage).getByRole("button", { name: "Pause" }));
    play(60000);
    expect(stage).toHaveTextContent("Fight 1 of 2");

    fireEvent.click(within(stage).getByRole("tab", { name: "Quarterfinals" }));
    expect(stage).toHaveTextContent("Fight 1 of 4");
    fireEvent.click(within(stage).getByRole("button", { name: "Next fight" }));
    expect(stage).toHaveTextContent("Fight 2 of 4");
    fireEvent.click(within(stage).getByRole("button", { name: "Skip to end" }));
    expect(stage).toHaveTextContent("That's the whole Quarterfinals.");
  });
});

it("recalls both previous victories before the next exchange", () => {
  const match = fought(2)[0];
  const beats = fightScript(match, LORE.fight, LORE.fates, {
    round: 2,
    previous: bracket.rounds[0],
  });
  expect(beats[3].kind).toBe("rivalry");
  expect(beats[3].line).toContain("beat");
  expect(beats[3].line).not.toContain("undefined");
});
