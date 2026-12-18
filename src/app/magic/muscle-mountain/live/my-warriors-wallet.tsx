"use client";

import { useConnectModal } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import { Web3Provider } from "@/components/Web3Provider";
import { MyWarriors } from "./my-warriors";

type Props = Omit<
  React.ComponentProps<typeof MyWarriors>,
  "address" | "onConnect"
>;

const Connected = (props: Props) => {
  const { address } = useAccount();
  const { openConnectModal } = useConnectModal();
  return (
    <MyWarriors
      {...props}
      address={address ?? null}
      onConnect={() => openConnectModal?.()}
    />
  );
};

// Reading the wallet only; nothing here signs or sends a transaction.
const MyWarriorsWallet = (props: Props) => (
  <Web3Provider synchronizeSession={false} authenticate={false}>
    <Connected {...props} />
  </Web3Provider>
);

export default MyWarriorsWallet;
