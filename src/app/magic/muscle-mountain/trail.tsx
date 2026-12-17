import { metalChrome } from "./styles";

const waypoints = [
  {
    name: "Base camp",
    text: "The mountain opens once. Send in as many Warriors as you like, with no cap on the field. Entry is free and you can walk away until sign-up closes. Fewer than 32 Warriors and the climb is called off, everyone returned.",
  },
  {
    name: "The draw",
    text: "Chainlink randomness shuffles the field. Nobody, the DAO included, picks who fights whom. Uneven fields hand a few Warriors a free first step.",
  },
  {
    name: "The ascent",
    text: "A round resolves every couple of days. You never need to watch live. Each fight is a fair coin flip, winners climb unharmed, and every loser rolls: death, the Forgotten Prison, or freedom.",
  },
  {
    name: "The summit",
    text: "The last Warrior standing is crowned Champion of Muscle Mountain and joins the Hall of Champions. Survivors go home. The imprisoned are auctioned off in the Forgotten Prison. The fallen are burned forever.",
  },
] as const;

// Waypoints rise left to right like switchbacks on desktop and stack on mobile.
const rise = ["md:mt-36", "md:mt-24", "md:mt-12", "md:mt-0"] as const;

export const Trail = () => (
  <ol className="relative mt-10 grid gap-8 md:grid-cols-4 md:gap-6">
    <svg
      aria-hidden
      viewBox="0 0 100 40"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 top-0 hidden h-44 w-full md:block"
    >
      <path
        d="M2 38 C 18 38, 20 28, 30 27 S 45 18, 55 17 S 72 8, 82 7 S 95 2, 98 2"
        fill="none"
        stroke="#ff5a3c"
        strokeOpacity="0.5"
        strokeWidth="0.6"
        strokeDasharray="1.5 1.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
    {waypoints.map((waypoint, index) => (
      <li key={waypoint.name} className={`relative ${rise[index]}`}>
        <span
          aria-hidden
          className="mb-4 block size-3 rotate-45 border-2 border-[#ff5a3c] bg-[#120a0d]"
        />
        <h3 className={`${metalChrome} text-2xl tracking-wide`}>
          {waypoint.name}
        </h3>
        <p className="mt-2 text-sm leading-6 text-[#f2efe8]/65">
          {waypoint.text}
        </p>
      </li>
    ))}
  </ol>
);
