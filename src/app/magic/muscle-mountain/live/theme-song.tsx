"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { pixel } from "../pixel";

const SRC = "/audio/muscle-mountain/flex-the-mountain.mp3";
const MUTED_KEY = "muscle-mountain:theme-muted";
const VOLUME = 0.35;

const readMuted = () => {
  try {
    return window.localStorage.getItem(MUTED_KEY) === "1";
  } catch {
    return false;
  }
};

const saveMuted = (muted: boolean) => {
  try {
    window.localStorage.setItem(MUTED_KEY, muted ? "1" : "0");
  } catch {
    // Storage blocked: the choice lasts for this visit only.
  }
};

const GESTURES = ["pointerdown", "keydown"] as const;

// "Flex the Mountain" on loop while Fight Night is on the page. Browsers only
// allow sound after the visitor interacts, so if the first try is blocked it
// starts on their first click or key press. Muting is remembered.
export const ThemeSong = () => {
  const audio = useRef<HTMLAudioElement>(null);
  const [muted, setMuted] = useState(readMuted);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const element = audio.current;
    if (!element || muted) return;
    element.volume = VOLUME;
    const stopWaiting = () =>
      GESTURES.forEach((name) => window.removeEventListener(name, start));
    function start() {
      stopWaiting();
      void element?.play()?.catch(() => undefined);
    }
    const attempt = element.play();
    if (attempt)
      attempt.catch(() =>
        GESTURES.forEach((name) =>
          window.addEventListener(name, start, { once: true }),
        ),
      );
    return () => {
      stopWaiting();
      element.pause();
    };
  }, [muted]);

  const toggle = () => {
    const next = !muted;
    saveMuted(next);
    setMuted(next);
  };

  return (
    <>
      <audio
        ref={audio}
        src={SRC}
        loop
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <button
        type="button"
        aria-pressed={!muted}
        onClick={toggle}
        title="Flex the Mountain"
        className={cn(
          muted ? pixel.button : pixel.buttonOn,
          "whitespace-nowrap",
        )}
      >
        <span aria-hidden className={cn(playing && "animate-pulse")}>
          ♪
        </span>{" "}
        {muted ? "Music off" : "Music on"}
      </button>
    </>
  );
};
