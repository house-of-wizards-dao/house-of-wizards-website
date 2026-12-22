import {
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  http,
  type Address,
} from "viem";
import { foundry, mainnet } from "viem/chains";
import { muscleMountainAbi } from "./abi";
import type { MountainContract } from "./live-types";

// What a player can do with one of their Warriors from the live page.
export type WarriorAction =
  // Send a Warrior up the mountain while sign-up is open.
  | { kind: "enter"; tokenId: string }
  // Take an entered Warrior back before the field reaches the minimum.
  | { kind: "withdraw"; tokenId: string }
  // Take back a Warrior that walked away, was crowned, or was refunded.
  | { kind: "claim"; tokenId: string; seasonId: number };

export const LOCAL_RPC = "http://127.0.0.1:8546";

export const mountainClient = (contract: MountainContract) =>
  createPublicClient({
    chain: contract.chainId === 31337 ? foundry : mainnet,
    transport: http(
      contract.chainId === 31337 ? LOCAL_RPC : process.env.NEXT_PUBLIC_RPC_URL,
      { timeout: 15_000, retryCount: 1 },
    ),
    cacheTime: 0,
  });

const safeTransferAbi = [
  {
    type: "function",
    name: "safeTransferFrom",
    stateMutability: "nonpayable",
    inputs: [
      { name: "from", type: "address" },
      { name: "to", type: "address" },
      { name: "tokenId", type: "uint256" },
    ],
    outputs: [],
  },
] as const;

// The mountain's errors, so a refusal from inside the transfer can be read.
const enterAbi = [
  ...safeTransferAbi,
  ...muscleMountainAbi.filter((item) => item.type === "error"),
];

// The contract call behind each action. Entering is a plain safe transfer of
// the Warrior to the mountain; the contract signs it up on receipt. Warriors
// always come back to the wallet that sent them.
export const enterRequest = (
  contract: MountainContract,
  tokenId: string,
  account: Address,
) =>
  ({
    account,
    chainId: contract.chainId,
    address: contract.warriors,
    abi: enterAbi,
    functionName: "safeTransferFrom",
    args: [account, contract.mountain, BigInt(tokenId)],
  }) as const;

export const withdrawRequest = (
  contract: MountainContract,
  tokenId: string,
  account: Address,
) =>
  ({
    account,
    chainId: contract.chainId,
    address: contract.mountain,
    abi: muscleMountainAbi,
    functionName: "withdraw",
    args: [BigInt(tokenId), account],
  }) as const;

export const claimRequest = (
  contract: MountainContract,
  seasonId: number,
  tokenId: string,
  account: Address,
) =>
  ({
    account,
    chainId: contract.chainId,
    address: contract.mountain,
    abi: muscleMountainAbi,
    functionName: "claim",
    args: [BigInt(seasonId), BigInt(tokenId), account],
  }) as const;

export const actionVerb: Record<WarriorAction["kind"], string> = {
  enter: "Sending your Warrior up the mountain",
  withdraw: "Withdrawing your Warrior",
  claim: "Bringing your Warrior home",
};

const contractErrors: Record<string, string> = {
  SignupNotOpen:
    "The gate is closed. You can only enter or withdraw during sign-up.",
  EntriesLocked:
    "The trail is sealed. Enough Warriors have entered, so every entry is final.",
  NotEntrantOwner: "Only the wallet that entered this Warrior can do that.",
  NotEntrant: "This Warrior isn't on the mountain.",
  NotClaimable: "This Warrior isn’t available to claim.",
  InvalidRecipient: "That wallet can't receive the Warrior.",
};

export const actionError = (error: unknown) => {
  if (error instanceof BaseError) {
    const reverted = error.walk(
      (cause) => cause instanceof ContractFunctionRevertedError,
    );
    if (
      reverted instanceof ContractFunctionRevertedError &&
      reverted.data?.errorName
    )
      return (
        contractErrors[reverted.data.errorName] ??
        "The mountain refused. Refresh the page and try again."
      );
    if (/user rejected|user denied/i.test(error.message))
      return "Cancelled in your wallet. Nothing was sent.";
    if (/insufficient funds/i.test(error.message))
      return "Your wallet needs a little ETH for the network fee.";
    return error.shortMessage;
  }
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
};
