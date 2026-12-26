import {
  AtomicReadyWalletRejectedUpgradeError,
  BaseError,
  BundleTooLargeError,
  ContractFunctionRevertedError,
  createPublicClient,
  http,
  parseAbi,
  WaitForCallsStatusTimeoutError,
  zeroAddress,
  type Address,
} from "viem";
import { foundry, mainnet } from "viem/chains";
import { muscleMountainAbi } from "./abi";
import type { MountainContract } from "./live-types";

// What a player can do with one of their Warriors from the live page.
export type WarriorAction =
  // Send a Warrior up the mountain while sign-up is open.
  | { kind: "enter"; tokenId: string; holder?: Address }
  | { kind: "enterFor"; tokenId: string; holder: Address; seasonId: number }
  | { kind: "approveEntry" | "revokeEntry"; tokenId: string }
  // Take an entered Warrior back before the field reaches the minimum.
  | { kind: "withdraw"; tokenId: string }
  // Take back a Warrior that walked away, was crowned, or was refunded.
  | { kind: "claim"; tokenId: string; seasonId: number }
  // Take back several at once, from a wallet that can send them together.
  | { kind: "claimAll"; tokenIds: string[]; seasonId: number };

// What a transaction's progress belongs to: one Warrior, or the whole batch.
export const ALL_CLAIMS = "all";
export const actionTarget = (action: WarriorAction) =>
  action.kind === "claimAll" ? ALL_CLAIMS : action.tokenId;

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

// The collection authorizes the sender. The previous holder keeps claim rights.
export const enterRequest = (
  contract: MountainContract,
  tokenId: string,
  account: Address,
  holder: Address = account,
) =>
  ({
    account,
    chainId: contract.chainId,
    address: contract.warriors,
    abi: enterAbi,
    functionName: "safeTransferFrom",
    args: [holder, contract.mountain, BigInt(tokenId)],
  }) as const;

export const delegatedEntryRequest = (
  contract: MountainContract,
  action: Extract<WarriorAction, { kind: "enterFor" }>,
  account: Address,
) =>
  ({
    account,
    chainId: contract.chainId,
    address: contract.mountain,
    abi: muscleMountainAbi,
    functionName: "enterFor",
    args: [BigInt(action.seasonId), action.holder, BigInt(action.tokenId)],
  }) as const;

const approvalAbi = parseAbi(["function approve(address to, uint256 tokenId)"]);

export const approvalRequest = (
  contract: MountainContract,
  tokenId: string,
  account: Address,
  enable: boolean,
) =>
  ({
    account,
    chainId: contract.chainId,
    address: contract.warriors,
    abi: approvalAbi,
    functionName: "approve",
    args: [enable ? contract.mountain : zeroAddress, BigInt(tokenId)],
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
  enterFor: "Entering the Warrior for its owner",
  approveEntry: "Approving this Warrior for delegated entry",
  revokeEntry: "Removing this Warrior’s approval",
  withdraw: "Withdrawing your Warrior",
  claim: "Bringing your Warrior home",
  claimAll: "Bringing your Warriors home",
};

const contractErrors: Record<string, string> = {
  SignupNotOpen:
    "The gate is closed. You can only enter or withdraw during sign-up.",
  EntriesLocked:
    "The trail is sealed. Enough Warriors have entered, so every entry is final.",
  NotEntrantOwner: "Only the Warrior’s original owner can do that.",
  NotEntryDelegate:
    "This wallet no longer has permission to enter this Warrior.",
  EntryApprovalRequired:
    "The owner needs to approve the tournament for this Warrior.",
  WrongStatus: "The season has changed. Refresh to see the current event.",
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
    if (error.walk((e) => e instanceof AtomicReadyWalletRejectedUpgradeError))
      return "Your wallet needs a smart account to claim together. You can still claim them one at a time.";
    if (error.walk((e) => e instanceof BundleTooLargeError))
      return "Your wallet can’t claim this many at once. Claim them one at a time instead.";
    if (error.walk((e) => e instanceof WaitForCallsStatusTimeoutError))
      return "Still waiting for the network. Check your wallet’s activity before trying again.";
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
