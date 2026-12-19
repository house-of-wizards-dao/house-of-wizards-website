"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { pixel } from "../pixel";

// The track opens with a long build-up: start, and loop back, at 1:29, so
// the two-second fade-in reaches full volume at 1:31.
const START_SECONDS = 89;
const SRC = `/audio/muscle-mountain/flex-the-mountain.mp3#t=${START_SECONDS}`;
const ON_KEY = "muscle-mountain:theme-on";
const VOLUME = 0.35;
const FADE_MS = 2000;
const FADE_STEP_MS = 50;

const readOn = () => {
  try {
    return window.localStorage.getItem(ON_KEY) === "1";
  } catch {
    return false;
  }
};

const saveOn = (on: boolean) => {
  try {
    window.localStorage.setItem(ON_KEY, on ? "1" : "0");
  } catch {
    // Storage blocked: the choice lasts for this visit only.
  }
};

const fades = new WeakMap<HTMLAudioElement, ReturnType<typeof setInterval>>();

const stopFade = (element: HTMLAudioElement) => {
  clearInterval(fades.get(element));
  fades.delete(element);
};

// Silent at first, rising to full volume once sound actually starts.
const fadeIn = (element: HTMLAudioElement) => {
  stopFade(element);
  const begun = Date.now();
  fades.set(
    element,
    setInterval(() => {
      const share = Math.min(1, (Date.now() - begun) / FADE_MS);
      element.volume = VOLUME * share;
      if (share === 1) stopFade(element);
    }, FADE_STEP_MS),
  );
};

const startWithFade = (element: HTMLAudioElement) => {
  element.volume = 0;
  element.addEventListener("playing", () => fadeIn(element), { once: true });
  return element.play();
};

const GESTURES = ["pointerdown", "keydown"] as const;

// "Flex the Mountain" for Fight Night, off until the visitor asks for it. Once
// they turn it on it loops from 1:29 and comes back on their next visit; as
// browsers only allow sound after an interaction, a returning visitor hears it
// from their first click or key press.
export const ThemeSong = () => {
  const audio = useRef<HTMLAudioElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [on, setOn] = useState(readOn);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const element = audio.current;
    if (!element || !on) return;
    const onGesture = (event: Event) => {
      // The button starts the song itself, and must not turn it off.
      if (
        event.target instanceof Node &&
        button.current?.contains(event.target)
      )
        return;
      stopWaiting();
      if (element.paused) void startWithFade(element).catch(() => undefined);
    };
    const stopWaiting = () =>
      GESTURES.forEach((name) => window.removeEventListener(name, onGesture));
    startWithFade(element).catch(() =>
      GESTURES.forEach((name) => window.addEventListener(name, onGesture)),
    );
    return () => {
      stopWaiting();
      stopFade(element);
      element.pause();
    };
  }, [on]);

  // Not the loop attribute: that would replay the build-up from 0:00.
  const loopFromStart = () => {
    const element = audio.current;
    if (!element) return;
    element.currentTime = START_SECONDS;
    void element.play()?.catch(() => undefined);
  };

  const press = () => {
    const element = audio.current;
    if (!on) {
      // The effect starts it, still inside this click's permission to play.
      saveOn(true);
      setOn(true);
    } else if (!playing && element) {
      // On from an earlier visit, but the browser held it back until now.
      void startWithFade(element).catch(() => undefined);
    } else {
      saveOn(false);
      setOn(false);
    }
  };

  return (
    <>
      <audio
        ref={audio}
        src={SRC}
        preload="none"
        onEnded={loopFromStart}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <button
        ref={button}
        type="button"
        aria-pressed={playing}
        onClick={press}
        title="Flex the Mountain"
        className={cn(
          playing ? pixel.buttonOn : pixel.button,
          "whitespace-nowrap",
        )}
      >
        <span aria-hidden className={cn(playing && "animate-pulse")}>
          ♪
        </span>{" "}
        {playing ? "Music on" : "Play the theme song"}
      </button>
    </>
  );
};
