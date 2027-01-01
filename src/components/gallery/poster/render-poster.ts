import { posterArtUrl } from "@/lib/poster/image-url";
import {
  POSTER_COMPANION_SIZE,
  POSTER_FEATURED_SIZE,
  POSTER_HEIGHT,
  POSTER_TITLE_LINE_HEIGHT,
  POSTER_TITLE_SIZE,
  POSTER_TRAIT_OPACITY,
  POSTER_WIDTH,
  POSTER_X_PADDING,
  POSTER_Y_PADDING,
  posterCompanionSlots,
  posterTitleMaxWidth,
  posterTraitDrawY,
  posterTraitPosition,
  wrapPosterTitle,
} from "@/lib/poster/layout";
import type { PosterTraitLabel } from "@/lib/poster/labels";
import type { LocalNftCollection } from "@/types/nft-metadata";

const featuredSize = POSTER_FEATURED_SIZE;
const companionSize = POSTER_COMPANION_SIZE;
const xPadding = POSTER_X_PADDING;
const yPadding = POSTER_Y_PADDING;

type RenderCharacterPosterInput = {
  collection: LocalNftCollection;
  tokenId: string;
  labels: readonly PosterTraitLabel[];
  companionIds: readonly string[];
  fontFamily: string;
};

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

const posterTitle = (collection: LocalNftCollection) => {
  if (collection === "warriors") return "Anatomy of a Warrior";
  if (collection === "souls") return "Anatomy of a Soul";
  return "Anatomy of a Wizard";
};

const drawGrid = (ctx: CanvasRenderingContext2D) => {
  const gridLinesX = 22;
  const gridCellSize = Math.trunc(POSTER_WIDTH / (gridLinesX + 3));
  const gridWidth = POSTER_WIDTH + gridCellSize;
  const gridHeight = POSTER_HEIGHT + gridCellSize;
  const stepSize = Math.trunc(gridWidth / (gridLinesX + 1));
  const offset = -Math.trunc(gridCellSize / 2);
  ctx.strokeStyle = "#4d4d4d";
  ctx.lineWidth = 1;
  for (let x = 0; x < gridWidth; x += stepSize) {
    const lineX = offset + x + 0.5;
    ctx.beginPath();
    ctx.moveTo(lineX, offset);
    ctx.lineTo(lineX, offset + gridHeight);
    ctx.stroke();
  }
  for (let y = 0; y < gridHeight; y += stepSize) {
    const lineY = offset + y + 0.5;
    ctx.beginPath();
    ctx.moveTo(offset, lineY);
    ctx.lineTo(offset + gridWidth, lineY);
    ctx.stroke();
  }
};

export const renderCharacterPoster = async (
  input: RenderCharacterPosterInput,
): Promise<Blob> => {
  const featured = await loadArt(posterArtUrl(input.collection, input.tokenId));
  if (!featured) throw new Error("Poster art unavailable");

  const canvas = document.createElement("canvas");
  canvas.width = POSTER_WIDTH;
  canvas.height = POSTER_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  ctx.fillStyle = "#151515";
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT);
  drawGrid(ctx);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    featured,
    Math.trunc(POSTER_WIDTH / 2) - Math.trunc(featuredSize / 2),
    Math.trunc(POSTER_HEIGHT / 2) - Math.trunc(featuredSize / 2),
    featuredSize,
    featuredSize,
  );

  const slots = posterCompanionSlots();
  const companionImages = await Promise.all(
    input.companionIds
      .slice(0, slots.length)
      .map((tokenId) => loadArt(posterArtUrl(input.collection, tokenId))),
  );
  companionImages.forEach((image, index) => {
    const slot = slots[index];
    if (!image || !slot) return;
    ctx.drawImage(image, slot.x, slot.y, slot.size, slot.size);
  });

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const title = posterTitle(input.collection);
  const titleSize = POSTER_TITLE_SIZE;
  ctx.font = `700 ${titleSize}px ${input.fontFamily}`;
  const titleLines = wrapPosterTitle(title, posterTitleMaxWidth(), (text) =>
    ctx.measureText(text).width,
  );
  const titleBoxTop = yPadding + companionSize + xPadding;
  const titleBoxHeight = Math.trunc(companionSize * 1.1);
  const titleLineHeight = titleSize * POSTER_TITLE_LINE_HEIGHT;
  const titleBlockHeight = titleLines.length * titleLineHeight;
  const titleStartY =
    titleBoxTop + (titleBoxHeight - titleBlockHeight) / 2 + titleLineHeight / 2;
  titleLines.forEach((line, index) => {
    ctx.fillText(
      line,
      POSTER_WIDTH / 2,
      titleStartY + index * titleLineHeight,
    );
  });

  const traitSize = Math.trunc(POSTER_WIDTH / 36);
  ctx.font = `${traitSize}px ${input.fontFamily}`;
  ctx.fillStyle = `rgba(255, 255, 255, ${POSTER_TRAIT_OPACITY})`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  for (const label of input.labels) {
    if (!label.text) continue;
    const position = posterTraitPosition(input.collection, label.partKey);
    ctx.fillText(
      label.text,
      position.x,
      posterTraitDrawY(position.y, traitSize),
    );
  }

  const subtitleY = Math.trunc(
    POSTER_HEIGHT - yPadding * 2 - featuredSize / 2 + xPadding / 2,
  );
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${Math.trunc(POSTER_WIDTH / 24)}px ${input.fontFamily}`;
  ctx.fillText(
    "Join the Cult",
    POSTER_WIDTH / 2,
    subtitleY + companionSize / 2,
  );
  ctx.font = `${Math.trunc(POSTER_WIDTH / 35)}px ${input.fontFamily}`;
  ctx.fillText(
    "forgottenrunes.com",
    POSTER_WIDTH / 2,
    subtitleY + Math.trunc(POSTER_WIDTH / 20) + companionSize / 2,
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw new Error("PNG export unavailable");
  return blob;
};
