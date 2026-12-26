"use client";

import { useAccount } from "wagmi";
import { Web3Provider } from "@/components/Web3Provider";
import { ClaimBanner } from "./claim-banner";

type Props = Omit<React.ComponentProps<typeof ClaimBanner>, "address">;

const Connected = (props: Props) => {
  const { address } = useAccount();
  return address ? <ClaimBanner {...props} address={address} /> : null;
};

// Reuse the navbar's wallet connection without starting another sign-in.
const ClaimBannerWallet = (props: Props) => (
  <Web3Provider synchronizeSession={false} authenticate={false}>
    <Connected {...props} />
  </Web3Provider>
);

export default ClaimBannerWallet;
