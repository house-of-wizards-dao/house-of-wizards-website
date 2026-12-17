import {
  BPS,
  expectedFates,
  type MountainOdds,
} from "@/lib/muscle-mountain/bracket";

// Highest ledge first, matching how the mountain is drawn.
const ledges = [
  { name: "Final", tier: 0 },
  { name: "Semifinals", tier: 1 },
  { name: "Quarterfinals", tier: 2 },
  { name: "Round of 16", tier: 3 },
  { name: "Earlier rounds", tier: 4 },
] as const;

const percent = (bps: number) => `${(bps / BPS) * 100}%`;
const count = (value: number) => Math.round(value).toLocaleString("en-US");

export const Ledges = ({ odds }: { odds: MountainOdds }) => {
  const widest = Math.max(
    1,
    ...ledges.map(({ tier }) => odds.death[tier] + odds.prison[tier]),
  );
  return (
    <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_22rem]">
      <div>
        <p className="mb-5 max-w-xl leading-7 text-[#f2efe8]/65">
          Only the loser of a fight rolls, so the climb always ends with a
          living champion. A loser either dies, is dragged to the Forgotten
          Prison and auctioned off, or walks away free. The danger climbs with
          each ledge.
        </p>
        <div className="mb-4 flex gap-5 text-xs font-semibold uppercase tracking-wide">
          <span className="flex items-center gap-2 text-[#ff5a3c]">
            <span aria-hidden className="size-2.5 bg-[#ff5a3c]" /> Death
          </span>
          <span className="flex items-center gap-2 text-[#b9a7c9]">
            <span aria-hidden className="size-2.5 bg-[#7d6a8c]" /> Forgotten
            Prison
          </span>
        </div>
        <dl className="space-y-2">
          {ledges.map(({ name, tier }, index) => (
            <div
              key={name}
              className="grid grid-cols-[8.5rem_1fr_6.5rem] items-center gap-3"
              style={{ paddingLeft: `${index * 1.25}rem` }}
            >
              <dt className="text-sm font-semibold uppercase tracking-wide text-[#f2efe8]/80">
                {name}
              </dt>
              <dd aria-hidden className="flex h-3 bg-[#2a161b]">
                <span
                  className="block h-full bg-[linear-gradient(90deg,#e2482b,#ff5a3c)]"
                  style={{ width: `${(odds.death[tier] / widest) * 100}%` }}
                />
                <span
                  className="block h-full bg-[#7d6a8c]"
                  style={{ width: `${(odds.prison[tier] / widest) * 100}%` }}
                />
              </dd>
              <dd className="text-right text-sm font-bold tabular-nums">
                <span className="text-[#ff5a3c]">
                  {percent(odds.death[tier])}
                </span>
                <span className="sr-only"> of losers die, </span>
                <span aria-hidden className="text-[#f2efe8]/30">
                  {" · "}
                </span>
                <span className="text-[#b9a7c9]">
                  {percent(odds.prison[tier])}
                </span>
                <span className="sr-only"> go to the Forgotten Prison</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 text-xs text-[#f2efe8]/45">
          Proposed odds, fixed before sign-up opens.
        </p>
      </div>
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#f2efe8]/50">
          Lost to the mountain, on average
        </h3>
        <dl className="mt-4 divide-y divide-[#f2efe8]/10">
          {[100, 1000, 5000].map((field) => {
            const fates = expectedFates(field, odds);
            return (
              <div
                key={field}
                className="flex items-baseline justify-between gap-4 py-3"
              >
                <dt className="text-sm text-[#f2efe8]/65">
                  {field.toLocaleString("en-US")} Warriors
                </dt>
                <dd className="flex items-baseline gap-4 tabular-nums">
                  <span className="text-right">
                    <span className="block text-3xl font-extrabold text-[#ff5a3c] font-stretch-condensed">
                      {count(fates.fallen)}
                    </span>
                    <span className="text-[10px] uppercase tracking-wide text-[#f2efe8]/45">
                      burned
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-3xl font-extrabold text-[#b9a7c9] font-stretch-condensed">
                      {count(fates.imprisoned)}
                    </span>
                    <span className="text-[10px] uppercase tracking-wide text-[#f2efe8]/45">
                      imprisoned
                    </span>
                  </span>
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
    </div>
  );
};
