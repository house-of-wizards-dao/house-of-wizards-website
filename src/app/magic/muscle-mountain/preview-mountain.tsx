import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import type { FoughtMatch } from "./live/fight-script";
import { Portrait, fateOf } from "./bracket-parts";
import { LEDGES, SUMMIT, MountainArt } from "./mountain-art";
import { pixel, PixelBars, PixelCrown, PixelFlame, PixelImpact } from "./pixel";
import type { PreviewRound } from "./preview";
import motion from "./live/fight.module.css";
import styles from "./preview.module.css";

type Pick = {
  selected: string | null;
  onSelect: (warrior: MountainWarrior) => void;
};

const Spot = ({
  warrior,
  result,
  selected,
  onSelect,
  champion = false,
  facingRight,
}: Pick & {
  warrior?: MountainWarrior;
  result?: FoughtMatch;
  champion?: boolean;
  facingRight?: boolean;
}) => {
  if (!warrior)
    return (
      <span aria-hidden className={styles.empty}>
        ?
      </span>
    );
  const fate = result ? fateOf(result, warrior) : "waiting";
  const picked = warrior.tokenId === selected;
  return (
    <button
      type="button"
      data-warrior={warrior.tokenId}
      aria-label={`Root for ${warrior.name} #${warrior.tokenId}${champion ? ", champion" : ""}`}
      aria-pressed={picked}
      onClick={() => onSelect(warrior)}
      className={cn(styles.spot, picked && styles.picked)}
    >
      <Portrait
        warrior={warrior}
        fate={fate}
        size="size-full"
        facingRight={facingRight}
        caged={fate === "jailed"}
      />
      {fate === "fallen" && (
        <PixelFlame
          className={cn(styles.flame, "absolute inset-x-0 bottom-0 size-full")}
        />
      )}
      {fate === "jailed" && (
        <span className="absolute inset-0 overflow-hidden">
          <PixelBars className={cn(motion.barsDrop, "size-full")} />
        </span>
      )}
    </button>
  );
};

type PreviewMountainProps = Pick & {
  rounds: PreviewRound[];
  revealed: number;
  active: FoughtMatch | undefined;
  clash: boolean;
  champion: MountainWarrior | null;
  paused: boolean;
};

export const PreviewMountain = ({
  rounds,
  revealed,
  active,
  clash,
  champion,
  paused,
  ...pick
}: PreviewMountainProps) => {
  const stage = useRef<HTMLDivElement>(null);
  const flyer = useRef<HTMLDivElement>(null);
  const rising = !clash && active?.winner;
  const summit =
    champion ?? (rising && rounds.at(-1)?.fights[0] === active ? rising : null);

  // Each ledge pans independently on narrow screens. Keep the summit fixed
  // and line up the current fight and its destination before lifting a winner.
  useLayoutEffect(() => {
    const root = stage.current;
    if (!root) return;
    const center = () => {
      for (const row of root.querySelectorAll<HTMLElement>("[data-row]")) {
        const focus =
          row.querySelector<HTMLElement>("[data-focus]") ??
          row.querySelector<HTMLElement>('[aria-pressed="true"]');
        if (!focus) {
          if (!revealed && !active) row.scrollLeft = 0;
          continue;
        }
        row.scrollLeft +=
          focus.getBoundingClientRect().left -
          row.getBoundingClientRect().left +
          (focus.offsetWidth - row.clientWidth) / 2;
      }
    };
    center();
    window.addEventListener("resize", center);
    return () => window.removeEventListener("resize", center);
  }, [active, pick.selected, revealed]);

  useLayoutEffect(() => {
    const sprite = flyer.current,
      root = stage.current;
    if (
      !sprite ||
      !root ||
      !rising ||
      !sprite.animate ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const from = root.querySelector<HTMLElement>(
      '[data-active] [data-warrior="' + rising.tokenId + '"]',
    );
    const to = root.querySelector<HTMLElement>(
      '[data-arrival] [data-warrior="' + rising.tokenId + '"]',
    );
    if (!from || !to) return;
    const bounds = root.getBoundingClientRect();
    const position = (node: HTMLElement) => {
      const rect = node.getBoundingClientRect();
      return `translate(${rect.left - bounds.left}px, ${rect.top - bounds.top}px) scale(${rect.width / sprite.offsetWidth})`;
    };
    const flight = sprite.animate(
      [
        { transform: position(from), opacity: 1 },
        { transform: position(to), opacity: 1 },
      ],
      { duration: 550, easing: "steps(10)" },
    );
    const arrival = to.animate([{ opacity: 0 }, { opacity: 0 }], 550);
    return () => {
      flight.cancel();
      arrival.cancel();
    };
  }, [rising]);

  useLayoutEffect(() => {
    for (const animation of stage.current?.getAnimations?.({ subtree: true }) ??
      []) {
      if (paused) animation.pause();
      else if (animation.playState === "paused") animation.play();
    }
  }, [paused]);

  return (
    <div ref={stage} className={styles.mountain} data-ledges>
      <div className={styles.art}>
        <MountainArt />
      </div>
      <div
        className={cn(styles.summit, champion && motion.coronation)}
        data-arrival={summit ? "" : undefined}
        style={{ bottom: `${100 - SUMMIT.top}%` }}
      >
        {champion ? (
          <PixelCrown className="absolute bottom-full left-1/2 w-7 -translate-x-1/2" />
        ) : (
          <span
            className={cn(
              pixel.pixelText,
              "absolute bottom-full bg-black/80 px-2 text-[11px] uppercase text-[#ffd27a]",
            )}
          >
            Champion
          </span>
        )}
        <Spot
          {...pick}
          champion={!!champion}
          warrior={summit ?? undefined}
          result={summit ? rounds.at(-1)?.fights[0] : undefined}
        />
      </div>
      {rounds.map(({ fights, start, name }, i) => {
        const shelf = LEDGES[rounds.length - i - 1];
        const previous = rounds[i - 1];
        return (
          <div
            key={name}
            className={cn(styles.ledge, i === 0 && styles.opening)}
            style={{ bottom: `${100 - shelf.top}%` }}
          >
            <h3 className={cn(pixel.pixelText, styles.plate)}>{name}</h3>
            <div data-row className={styles.row}>
              <ol
                className={styles.strip}
                style={{ width: `${shelf.right - shelf.left}%` }}
              >
                {fights.map((fight, index) => {
                  const current = active === fight;
                  const result = start + index < revealed ? fight : undefined;
                  const parent = previous && previous.start + index * 2;
                  const arriving =
                    previous &&
                    (previous.fights[index * 2] === active ||
                      previous.fights[index * 2 + 1] === active);
                  return (
                    <li
                      key={index}
                      className={cn(
                        styles.match,
                        current && styles.active,
                        current && clash && styles.clash,
                      )}
                      data-focus={current || arriving ? "" : undefined}
                      data-active={current ? "" : undefined}
                      data-arrival={arriving ? "" : undefined}
                    >
                      <Spot
                        {...pick}
                        facingRight
                        warrior={
                          !previous || parent < revealed
                            ? fight.first
                            : undefined
                        }
                        result={result}
                      />
                      {current && clash && (
                        <PixelImpact
                          className={cn(
                            motion.impact,
                            "pointer-events-none absolute left-1/2 z-10 size-12 -translate-x-1/2",
                          )}
                        />
                      )}
                      <Spot
                        {...pick}
                        warrior={
                          !previous || parent + 1 < revealed
                            ? fight.second
                            : undefined
                        }
                        result={result}
                      />
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        );
      })}
      {rising && (
        <div
          ref={flyer}
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 z-20 size-12 origin-top-left opacity-0"
        >
          <Portrait warrior={rising} fate="climbing" size="size-12" />
        </div>
      )}
    </div>
  );
};
