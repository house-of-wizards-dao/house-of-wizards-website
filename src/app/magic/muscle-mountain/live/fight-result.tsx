import { useEffect } from "react";
import { fightLink } from "./share";
import { finishReplay } from "./replay-progress";
import type { SeasonBracket } from "@/lib/muscle-mountain/bracket";
import { warriorPath } from "@/lib/muscle-mountain/live-bracket";
import {
  tributeFor,
  type MountainWarrior,
} from "@/lib/muscle-mountain/warriors";
import { cn } from "@/lib/utils";
import { Summit } from "../bracket-parts";
import { pixel, PixelFlame } from "../pixel";
import { metalChrome } from "../styles";
import type { useFavorites } from "./favorites";
import type { FoughtMatch } from "./fight-script";
import motion from "./fight.module.css";
import { Poster } from "./poster";

export type ReplayContext = {
  bracket: SeasonBracket<MountainWarrior>;
  season: number;
  scope?: string;
  base: string;
  favorites: ReturnType<typeof useFavorites>;
};

const Coronation = ({ bracket, season, base }: ReplayContext) => {
  const champion = bracket.champion;
  if (!champion) return null;
  const victories =
    warriorPath(bracket, champion.tokenId)?.steps.filter(
      (step) => step.result === "won",
    ) ?? [];
  const count = bracket.shape.size - bracket.shape.byes;
  return (
    <section
      aria-label="Coronation"
      className={cn(
        pixel.frameGold,
        motion.coronation,
        "mt-6 bg-[#160b11] p-5",
      )}
    >
      <h3 className={cn(metalChrome, "text-4xl")}>
        The mountain has a champion
      </h3>
      <p className="my-4">
        {count.toLocaleString("en-US")} Warriors answered the call. One reached
        the summit.
      </p>
      <Summit champion={champion} />
      <p className={cn(pixel.pixelText, "my-3 text-[#ffd27a]")}>
        {victories.length} {victories.length === 1 ? "victory" : "victories"}
      </p>
      <ol className="mx-auto max-w-md divide-y divide-white/15 text-sm">
        {victories.map((step) => (
          <li
            key={step.round}
            className="flex flex-wrap justify-between gap-2 py-2"
          >
            <span className="text-[#ffb580]">{step.name}</span>
            {step.opponent && (
              <a
                className="underline"
                href={base + "&warrior=" + step.opponent.tokenId}
              >
                {step.opponent.name}
              </a>
            )}
          </li>
        ))}
      </ol>
      <Poster
        warrior={champion}
        outcome="Champion of Muscle Mountain"
        highest="Final"
        wins={victories.length}
        season={season}
        inscription="The titan forgot his own name. He will never forget yours."
        label="Download champion poster"
      />
      <a
        className="mt-4 inline-block text-[#ffd27a] underline"
        href={base + "&results=1#chronicle"}
      >
        Visit the Hall of Champions
      </a>
    </section>
  );
};

// Reveal only this bout. An old replay should never give away a later victory.
export const FightResult = ({
  context,
  match,
  round,
}: {
  context: ReplayContext;
  match: FoughtMatch;
  round: number;
}) => {
  const { bracket, base, season, favorites, scope } = context;
  useEffect(() => {
    if (scope) finishReplay(scope, fightLink(base, round, match.index));
  }, [scope, base, round, match.index]);
  const { winner, loser, fate } = match;
  const final =
    round === bracket.shape.rounds &&
    bracket.champion?.tokenId === winner.tokenId;
  const fallen = fate === "fell";
  const ledge = bracket.rounds[round - 1].name;
  const following = favorites.ids.includes(winner.tokenId);
  const wins = fallen
    ? (warriorPath(bracket, loser.tokenId)?.steps.filter(
        (step) => step.result === "won",
      ).length ?? 0)
    : 0;
  return (
    <div className="mx-auto max-w-xl text-center">
      {final && <Coronation {...context} />}
      {fallen && (
        <section
          aria-label="The titan remembers"
          className="mt-6 border-t border-[#ffb580]/35 pt-5"
        >
          <PixelFlame className="mx-auto h-10 w-8" />
          <p
            className={cn(
              pixel.pixelText,
              "mt-3 text-sm uppercase text-[#ffd27a]",
            )}
          >
            The titan remembers
          </p>
          <h3 className={cn(metalChrome, "mt-2 text-3xl")}>
            {loser.name} #{loser.tokenId}
          </h3>
          <p className="mt-2 text-[#ff927d]">Burned permanently</p>
          <p>
            {loser.name} fell to {winner.name} in the {ledge}.
          </p>
          <Poster
            warrior={loser}
            outcome="Burned"
            highest={ledge}
            wins={wins}
            season={season}
            inscription={tributeFor(loser)}
            label="Download memorial poster"
          />
        </section>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-sm text-[#ffd27a]">
        <a className="underline" href={base + "&warrior=" + loser.tokenId}>
          {fallen ? "View tribute" : loser.name + " · Record"}
        </a>
        <a className="underline" href={base + "&warrior=" + winner.tokenId}>
          {winner.name} · Record
        </a>
        <button
          type="button"
          className={cn(pixel.button, "max-w-full whitespace-normal")}
          aria-pressed={following}
          onClick={() => favorites.toggle(winner.tokenId)}
        >
          {following ? "Unfollow" : "Follow"} {winner.name}
        </button>
      </div>
      {scope && (
        <a
          className="mt-4 inline-block text-[#ffd27a] underline"
          href={base + "&mine=1"}
        >
          My fights and claims
        </a>
      )}
    </div>
  );
};
