import { cn } from "@/lib/utils";
import styles from "./pixel.module.css";

// Hand-placed pixel sprites. Each row is a string; letters pick a colour
// from the palette and "." is empty. Drawn crisp at any scale.
type Palette = Record<string, string>;

const Sprite = ({
  rows,
  palette,
  className,
}: {
  rows: readonly string[];
  palette: Palette;
  className?: string;
}) => (
  <g className={className}>
    {rows.flatMap((row, y) =>
      [...row].map((cell, x) =>
        cell === "." ? null : (
          <rect
            key={`${x}-${y}`}
            x={x}
            y={y}
            width={1}
            height={1}
            fill={palette[cell]}
          />
        ),
      ),
    )}
  </g>
);

const FIRE: Palette = {
  w: "#fff3c4",
  y: "#ffd27a",
  o: "#ff8a3c",
  r: "#ff5a3c",
  d: "#b3202a",
  k: "#5a1018",
};

const FLAME_A = [
  "...r....",
  "..rr..r.",
  "..ror.r.",
  ".rooorr.",
  ".royoor.",
  "rroyyorr",
  "royywyor",
  "roywwyor",
  "droyyord",
  ".ddrrdd.",
] as const;

const FLAME_B = [
  "....r...",
  ".r.rr...",
  ".r.ror..",
  ".rrooor.",
  ".rooyor.",
  "rroyyorr",
  "royywyor",
  "roywwyor",
  "droyyord",
  ".ddrrdd.",
] as const;

// A flickering pixel flame.
export const PixelFlame = ({
  className,
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) => (
  <svg
    aria-hidden
    viewBox="0 0 8 10"
    shapeRendering="crispEdges"
    className={className}
    style={style}
  >
    <Sprite rows={FLAME_A} palette={FIRE} className={styles.flickerA} />
    <Sprite rows={FLAME_B} palette={FIRE} className={styles.flickerB} />
  </svg>
);

const IRON: Palette = {
  ...FIRE,
  s: "#8f8393",
  m: "#5b4c55",
  n: "#2b2026",
};

const BOWL = [
  "nmmmmmmn",
  ".nsssmn.",
  "..nmmn..",
  "...nn...",
  "...mn...",
  "...mn...",
  "...mn...",
  "...mn...",
  "..nmmn..",
] as const;

// A brazier like the ones on the hero art's towers: a flame on an iron stand.
export const PixelTorch = ({ className }: { className?: string }) => (
  <svg
    aria-hidden
    viewBox="0 0 8 19"
    shapeRendering="crispEdges"
    className={className}
  >
    <Sprite rows={FLAME_A} palette={FIRE} className={styles.flickerA} />
    <Sprite rows={FLAME_B} palette={FIRE} className={styles.flickerB} />
    <g transform="translate(0 10)">
      <Sprite rows={BOWL} palette={IRON} />
    </g>
  </svg>
);

const CROWN = [
  "y..y..y..y",
  "yy.yy.yy.y",
  "yyyyyyyyyy",
  "ywyyryyyyw",
  "yyyrrryyyy",
  "oooooooooo",
] as const;

export const PixelCrown = ({ className }: { className?: string }) => (
  <svg
    aria-hidden
    viewBox="0 0 10 6"
    shapeRendering="crispEdges"
    className={className}
  >
    <Sprite rows={CROWN} palette={FIRE} />
  </svg>
);

const SKULL_FIRE = [
  "..r.r...",
  ".rorr.r.",
  ".rooyor.",
  "royyyyor",
  "droyyord",
  ".ddrrdd.",
] as const;

// Small corner badges for portraits: burned and imprisoned.
export const PixelBurned = ({ className }: { className?: string }) => (
  <svg
    aria-hidden
    viewBox="0 0 8 6"
    shapeRendering="crispEdges"
    className={className}
  >
    <Sprite rows={SKULL_FIRE} palette={FIRE} />
  </svg>
);

const LOCK = [
  ".nnnn.",
  "n....n",
  "n....n",
  "ssssss",
  "smnnms",
  "smnnms",
  "sssmss",
] as const;

export const PixelLock = ({ className }: { className?: string }) => (
  <svg
    aria-hidden
    viewBox="0 0 6 7"
    shapeRendering="crispEdges"
    className={className}
  >
    <Sprite
      rows={LOCK}
      palette={{ ...IRON, n: "#b9a7c9", s: "#7d6a8c", m: "#2a1d33" }}
    />
  </svg>
);

const IMPACT = [
  "y...y...y",
  ".y..y..y.",
  "..yowoy..",
  "...www...",
  "yyowwwoyy",
  "...www...",
  "..yowoy..",
  ".y..y..y.",
  "y...y...y",
] as const;

// The flash where a hit lands in a Fight Night replay.
export const PixelImpact = ({ className }: { className?: string }) => (
  <svg
    aria-hidden
    viewBox="0 0 9 9"
    shapeRendering="crispEdges"
    className={className}
  >
    <Sprite rows={IMPACT} palette={FIRE} />
  </svg>
);

const BARS = [
  "nnnnnnnnnnnn",
  "smnnmsmnnmsm",
  ".s..s..s..s.",
  ".s..s..s..s.",
  ".s..s..s..s.",
  ".s..s..s..s.",
  ".s..s..s..s.",
  ".s..s..s..s.",
  ".s..s..s..s.",
  ".s..s..s..s.",
  "smnnmsmnnmsm",
  "nnnnnnnnnnnn",
] as const;

// Forgotten Prison bars that drop over an imprisoned Warrior.
export const PixelBars = ({ className }: { className?: string }) => (
  <svg
    aria-hidden
    viewBox="0 0 12 12"
    shapeRendering="crispEdges"
    preserveAspectRatio="none"
    className={className}
  >
    <Sprite
      rows={BARS}
      palette={{ ...IRON, n: "#2a1d33", s: "#b9a7c9", m: "#7d6a8c" }}
    />
  </svg>
);

export const pixel = styles;

export const PixelPanel = ({
  className,
  hot,
  children,
}: {
  className?: string;
  hot?: boolean;
  children: React.ReactNode;
}) => (
  <div
    className={cn(
      hot ? styles.frameHot : styles.frame,
      styles.stone,
      className,
    )}
  >
    {children}
  </div>
);
