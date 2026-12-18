import { cn } from "@/lib/utils";
import styles from "./ambient.module.css";
import { PixelFlame } from "./pixel";

export const ambient = styles;

// Where the two summit braziers burn in ledges.png, in percent of the image.
const BRAZIERS = [41.5, 58.4] as const;

// Fixed so server and browser draw the same embers.
const EMBERS = Array.from({ length: 14 }, (_, i) => ({
  left: 6 + ((i * 37) % 88),
  bottom: 2 + ((i * 13) % 30),
  delay: (i * 0.9) % 7,
  rise: 6 + (i % 4),
  drift: ((i % 5) - 2) * 10,
}));

// Life for the ledges art while the mountain waits between rounds: brazier
// flames, glowing lava, rising embers and the odd flash of lightning. It
// sits over the art and under the Warriors, and never takes a click.
export const MountainAmbience = () => (
  <div
    aria-hidden
    className="pointer-events-none absolute inset-0 overflow-hidden"
  >
    <div
      className={cn(
        styles.lava,
        "absolute inset-x-0 bottom-0 h-3/4 bg-[radial-gradient(ellipse_at_50%_100%,#ff3c1e_0%,transparent_65%)] mix-blend-screen",
      )}
    />
    <div
      className={cn(
        styles.lightning,
        "absolute inset-x-0 top-0 h-1/3 bg-[#ffd9d0] mix-blend-overlay",
      )}
    />
    {BRAZIERS.map((left) => (
      <PixelFlame
        key={left}
        className="absolute top-[1.5%] h-[7%] w-[2.6%] -translate-x-1/2"
        style={{ left: `${left}%` }}
      />
    ))}
    {EMBERS.map((ember, i) => (
      <span
        key={i}
        className={styles.ember}
        style={
          {
            left: `${ember.left}%`,
            bottom: `${ember.bottom}%`,
            "--delay": `${ember.delay}s`,
            "--rise": `${ember.rise}s`,
            "--drift": `${ember.drift}px`,
          } as React.CSSProperties
        }
      />
    ))}
  </div>
);
