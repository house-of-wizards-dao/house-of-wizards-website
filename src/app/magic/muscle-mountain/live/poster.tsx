"use client";
import { useState } from "react";
import { MOUNTAIN_EVENT_NAME } from "@/lib/muscle-mountain/event-name";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { cn } from "@/lib/utils";
import { pixel } from "../pixel";

type RecordDetails = {
  warrior: MountainWarrior;
  outcome: string;
  highest: string;
  wins: number;
  inscription?: string;
};

type PosterRequest =
  | { kind: "entry"; warrior: MountainWarrior }
  | (RecordDetails & { kind: "record"; line: string });

const loadArt = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    const timer = setTimeout(() => resolve(null), 6000);
    const done = (value: HTMLImageElement | null) => {
      clearTimeout(timer);
      resolve(value);
    };
    image.crossOrigin = "anonymous";
    image.onload = () => done(image);
    image.onerror = () => done(null);
    image.src = src;
  });

// Render only on demand. Missing CORS permission or missing art still leaves
// a printable nameplate with the real result and Warrior number.
export const renderPoster = async (
  element: HTMLElement,
  request: PosterRequest,
) => {
  const { warrior } = request;
  const style = getComputedStyle(element);
  const metal = style.getPropertyValue("--font-metal") || "serif";
  const pixels = style.getPropertyValue("--font-pixel") || "monospace";
  const [back, portrait] = await Promise.all([
    loadArt("/img/muscle-mountain/climb/the-summit.jpg"),
    loadArt(warrior.imageUrl),
    document.fonts.ready,
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const night = "#120a0d",
    gold = "#ffd27a",
    ivory = "#fff3d8",
    fire = "#ff7755";
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const text = (
    value: string,
    y: number,
    size: number,
    color = ivory,
    font = pixels,
  ) => {
    ctx.textAlign = "center";
    ctx.font = `${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.fillText(value, 540, y, 940);
  };
  box(0, 0, 1080, 1350, night);
  if (back) {
    const scale = Math.max(1080 / back.width, 1350 / back.height);
    ctx.drawImage(
      back,
      (1080 - back.width * scale) / 2,
      (1350 - back.height * scale) / 2,
      back.width * scale,
      back.height * scale,
    );
    const shade = ctx.createLinearGradient(0, 0, 0, 1350);
    shade.addColorStop(0, "#120a0deb");
    shade.addColorStop(0.36, "#120a0d22");
    shade.addColorStop(0.65, "#120a0dee");
    shade.addColorStop(1, night);
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 1080, 1350);
  }
  ctx.strokeStyle = gold;
  ctx.lineWidth = 6;
  ctx.strokeRect(28, 28, 1024, 1294);
  for (const x of [20, 1032])
    for (const y of [20, 1302]) box(x, y, 28, 28, fire);
  const entry = request.kind === "entry";
  if (entry) {
    text(MOUNTAIN_EVENT_NAME.toUpperCase(), 192, 112, "#7a0f1c", metal);
    text(MOUNTAIN_EVENT_NAME.toUpperCase(), 185, 112, ivory, metal);
  } else text(MOUNTAIN_EVENT_NAME, 180, 92, ivory, metal);
  const size = entry ? 600 : 444;
  const left = (1080 - size) / 2;
  box(left - 16, 268, size + 32, size + 32, night);
  box(left - 8, 276, size + 16, size + 16, gold);
  box(left, 284, size, size, night);
  ctx.imageSmoothingEnabled = false;
  if (portrait) ctx.drawImage(portrait, left, 284, size, size);
  else text("#" + warrior.tokenId, 328 + size / 2, 118, gold);
  const number = `◆    WARRIOR #${warrior.tokenId}    ◆`;
  if (entry) {
    ctx.save();
    ctx.translate(540, 890);
    ctx.rotate(-0.065);
    ctx.translate(-540, 0);
    box(132, -66, 816, 132, night);
    box(140, -58, 800, 116, gold);
    box(146, -52, 788, 104, "#a01422");
    text("OFFICIALLY ENTERED", 23, 68, ivory);
    ctx.restore();
    text(number, 1034, 36, gold);
    text(warrior.name, 1124, 82, ivory, metal);
    box(164, 1166, 752, 3, fire);
    text("Try not to get flexed on by the mountain.", 1250, 46, gold);
  } else {
    const { outcome, wins, highest, line } = request;
    text(number, 811, 34, gold);
    text(warrior.name, 906, 79, ivory, metal);
    text(outcome.toUpperCase(), 984, 46, fire);
    box(164, 1027, 752, 3, gold);
    text(
      `${highest}    ·    ${wins} ${wins === 1 ? "victory" : "victories"}`,
      1100,
      44,
    );
    ctx.font = `37px ${pixels}`;
    if (ctx.measureText(line).width > 940) {
      const split = line.lastIndexOf(" ", Math.ceil(line.length / 2));
      text(line.slice(0, split), 1168, 34, gold);
      text(line.slice(split + 1), 1210, 34, gold);
    } else text(line, 1195, 37, gold);
    text("THE CHRONICLE OF MUSCLE MOUNTAIN", 1272, 25, "#dab49c");
  }
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw new Error("PNG export unavailable");
  const filename = `muscle-mountain-mayhem-warrior-${warrior.tokenId}${entry ? "-entry" : ""}.png`;
  return {
    file: new File([blob], filename, { type: "image/png" }),
    hasPortrait: !!portrait,
  };
};

const download = (file: File) => {
  const anchor = document.createElement("a");
  anchor.download = file.name;
  anchor.href = URL.createObjectURL(file);
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
};

const lines = [
  "The titan remembers my name.",
  "Never skip leg day.",
  "Meet me on the mountain.",
];
export const Poster = ({
  label = "Download poster",
  ...record
}: RecordDetails & { label?: string }) => {
  const [line, setLine] = useState(lines[0]);
  const [state, setState] = useState<"ready" | "drawing" | "missing" | "error">(
    "ready",
  );
  return (
    <div className="mt-5 space-y-3">
      {record.inscription ? (
        <p className="text-[#ffd27a]">{record.inscription}</p>
      ) : (
        <label className="block text-sm">
          Poster walkout line
          <select
            className="mt-1 block w-full bg-[#0d0709] px-2 py-2"
            value={line}
            onChange={(e) => setLine(e.target.value)}
          >
            {lines.map((text) => (
              <option key={text}>{text}</option>
            ))}
          </select>
        </label>
      )}
      <button
        type="button"
        className={cn(pixel.buttonOn, "w-full")}
        disabled={state === "drawing"}
        onClick={async (e) => {
          setState("drawing");
          try {
            const { file, hasPortrait } = await renderPoster(e.currentTarget, {
              ...record,
              kind: "record",
              line: record.inscription ?? line,
            });
            download(file);
            setState(hasPortrait ? "ready" : "missing");
          } catch {
            setState("error");
          }
        }}
      >
        {state === "drawing" ? "Making your poster…" : label}
      </button>
      {state === "missing" && (
        <p role="status" className="text-sm">
          The portrait was unavailable. This poster uses the Warrior number.
        </p>
      )}
      {state === "error" && (
        <p role="alert" className="text-sm">
          The poster could not be saved. Try again or copy the record link.
        </p>
      )}
    </div>
  );
};
