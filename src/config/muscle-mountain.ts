import type { Address } from "viem";

type MuscleMountainConfig = {
  /** Shows the event on the production site. Previews and development always show it. */
  enabled: boolean;
  /** Tournament contract on Ethereum mainnet, or null before it is deployed. */
  address: Address | null;
};

// Launch switches. Changing one takes effect when the commit reaches main.
export const muscleMountainConfig: MuscleMountainConfig = {
  enabled: false,
  address: null,
};
