import {
  BPS,
  expectedBurns,
  type DeathOdds,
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

export const Ledges = ({ odds }: { odds: DeathOdds }) => (
  <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_20rem]">
    <div>
      <p className="mb-5 max-w-xl leading-7 text-[#f2efe8]/65">
        Only the loser of a fight rolls for death, so the climb always ends with
        a living champion. The chance climbs with each ledge.
      </p>
      <dl className="space-y-2">
        {ledges.map(({ name, tier }, index) => (
          <div
            key={name}
            className="grid grid-cols-[8.5rem_1fr_3.5rem] items-center gap-3"
            style={{ paddingLeft: `${index * 1.25}rem` }}
          >
            <dt className="text-sm font-semibold uppercase tracking-wide text-[#f2efe8]/80">
              {name}
            </dt>
            <dd aria-hidden className="h-3 bg-[#1d2638]">
              <span
                className="block h-full bg-[linear-gradient(90deg,#e2482b,#ff8a4c)]"
                style={{
                  width: `${(odds[tier] / Math.max(1, ...odds)) * 100}%`,
                }}
              />
            </dd>
            <dd className="text-right text-sm font-bold tabular-nums text-[#ff8a4c]">
              {percent(odds[tier])}
              <span className="sr-only"> of losers die</span>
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
        {[100, 1000, 5000].map((field) => (
          <div key={field} className="flex items-baseline justify-between py-3">
            <dt className="text-sm text-[#f2efe8]/65">
              {field.toLocaleString("en-US")} Warriors
            </dt>
            <dd className="text-4xl font-extrabold tabular-nums font-stretch-condensed">
              {Math.round(expectedBurns(field, odds)).toLocaleString("en-US")}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  </div>
);
