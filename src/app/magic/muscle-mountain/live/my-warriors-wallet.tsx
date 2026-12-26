"use client";
import { signupOpen } from "@/lib/muscle-mountain/gate";

import { useConnectModal } from "@rainbow-me/rainbowkit";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  useAccount,
  useCapabilities,
  useConfig,
  useSwitchChain,
  useWriteContract,
} from "wagmi";
import { getAccount, sendCalls, waitForCallsStatus } from "wagmi/actions";
import { isAddress, type Hash } from "viem";
import { Web3Provider } from "@/components/Web3Provider";
import { muscleMountainAbi } from "@/lib/muscle-mountain/abi";
import {
  actionError,
  actionTarget,
  actionVerb,
  approvalRequest,
  claimRequest,
  delegatedEntryRequest,
  enterRequest,
  mountainClient,
  withdrawRequest,
  type WarriorAction,
} from "@/lib/muscle-mountain/actions";
import type { WalletWarrior } from "@/lib/muscle-mountain/warriors";
import { isClaimable } from "./claims";
import { MyWarriors, type ActionState } from "./my-warriors";

type Props = Omit<
  React.ComponentProps<typeof MyWarriors>,
  "address" | "onConnect" | "actions"
> & {
  // Ask the page to re-read the mountain after a transaction lands.
  onChanged: () => void;
};

// A transaction hash, or the wallet's own ID for a batch.
type Sent = Hash | { id: string };

const isPermission = (entry: unknown) => {
  if (!entry || typeof entry !== "object" || !("kind" in entry)) return false;
  if (entry.kind === "holder")
    return (
      "approval" in entry &&
      (entry.approval === "none" ||
        entry.approval === "token" ||
        entry.approval === "collection")
    );
  return (
    "holder" in entry &&
    typeof entry.holder === "string" &&
    isAddress(entry.holder) &&
    (entry.kind === "operator" ||
      (entry.kind === "delegate" &&
        "approved" in entry &&
        typeof entry.approved === "boolean"))
  );
};

const isWarrior = (value: unknown): value is WalletWarrior =>
  typeof value === "object" &&
  value !== null &&
  "tokenId" in value &&
  typeof value.tokenId === "string" &&
  "name" in value &&
  typeof value.name === "string" &&
  "imageUrl" in value &&
  typeof value.imageUrl === "string" &&
  (!("entry" in value) || isPermission(value.entry));

// The wallet's Warriors, read while sign-up is open. `version` re-reads them
// after a transaction.
const useHoldings = (
  address: string | undefined,
  enabled: boolean,
  version: number,
  tokenId: string,
  delegated = false,
) => {
  const key = [address, tokenId, version, delegated].join(":");
  const [holdings, setHoldings] = useState<{
    for: string;
    warriors: WalletWarrior[] | null;
    failed: boolean;
  } | null>(null);
  useEffect(() => {
    if (!address || !enabled) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ address });
    if (tokenId) query.set("tokenId", tokenId);
    if (delegated) query.set("delegated", "1");
    fetch(`/api/muscle-mountain/wallet?${query}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        const body: unknown = await response.json();
        const list =
          typeof body === "object" && body !== null && "warriors" in body
            ? body.warriors
            : null;
        if (!Array.isArray(list)) throw new Error("Unexpected response");
        setHoldings({
          for: key,
          warriors: list.filter(isWarrior),
          failed:
            typeof body === "object" &&
            body !== null &&
            "incomplete" in body &&
            body.incomplete === true,
        });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setHoldings({ for: key, warriors: null, failed: true });
      });
    return () => controller.abort();
  }, [address, enabled, delegated, tokenId, key]);
  return enabled && holdings?.for === key ? holdings : null;
};

const Connected = ({ onChanged, ...props }: Props) => {
  const { address, isConnected } = useAccount();
  const { openConnectModal } = useConnectModal();
  const config = useConfig();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const [state, setState] = useState<ActionState>({ kind: "idle" });
  const [version, setVersion] = useState(0);
  const lock = useRef(false);
  const { event, chainNow } = props;
  const contract = event.contract;
  const owner = address?.toLowerCase();
  const claims = event.entrants.filter(
    (entrant) => entrant.owner === owner && isClaimable(event, entrant),
  ).length;
  // Wallets that don't know the question simply keep the separate buttons.
  const { data: capabilities } = useCapabilities({
    account: address,
    chainId: contract.chainId,
    query: { enabled: isConnected && claims > 1, staleTime: Infinity },
  });
  const atomic = capabilities?.atomic?.status;
  const [lookup, setLookup] = useState("");
  const open = signupOpen(event, chainNow);
  const holdings = useHoldings(address, open, version, lookup);
  const delegated = useHoldings(address, open && !lookup, version, "", true);
  const available = new Map(
    [...(holdings?.warriors ?? []), ...(delegated?.warriors ?? [])].map((w) => [
      w.tokenId,
      w,
    ]),
  );
  const loading = !holdings || (!lookup && !delegated);
  const run = useCallback(
    async (action: WarriorAction, onConfirmed?: () => void) => {
      if (!address || lock.current) return;
      lock.current = true;
      const target = actionTarget(action);
      setState({
        kind: "busy",
        tokenId: target,
        label: "Confirm in your wallet",
      });
      try {
        if (getAccount(config).chainId !== contract.chainId)
          await switchChainAsync({ chainId: contract.chainId });
        const client = mountainClient(contract);
        // A dry run first, so a refusal is explained before the wallet asks.
        const send = async (): Promise<Sent> => {
          switch (action.kind) {
            case "enter": {
              const request = enterRequest(
                contract,
                action.tokenId,
                address,
                action.holder,
              );
              await client.simulateContract(request);
              return writeContractAsync(request);
            }
            case "enterFor": {
              const request = delegatedEntryRequest(contract, action, address);
              await client.simulateContract(request);
              return writeContractAsync(request);
            }
            case "approveEntry":
            case "revokeEntry": {
              const enable = action.kind === "approveEntry";
              const [holder, , approval] = await client.readContract({
                address: contract.mountain,
                abi: muscleMountainAbi,
                functionName: "entryAccess",
                args: [address, BigInt(action.tokenId)],
              });
              if (holder !== address || approval !== (enable ? 0 : 1))
                throw new Error(
                  "Ownership or approval changed. Refresh and try again.",
                );
              const request = approvalRequest(
                contract,
                action.tokenId,
                address,
                enable,
              );
              await client.simulateContract(request);
              return writeContractAsync(request);
            }
            case "withdraw": {
              const request = withdrawRequest(
                contract,
                action.tokenId,
                address,
              );
              await client.simulateContract(request);
              return writeContractAsync(request);
            }
            case "claim": {
              const request = claimRequest(
                contract,
                action.seasonId,
                action.tokenId,
                address,
              );
              await client.simulateContract(request);
              return writeContractAsync(request);
            }
            case "claimAll": {
              const requests = action.tokenIds.map((tokenId) =>
                claimRequest(contract, action.seasonId, tokenId, address),
              );
              await Promise.all(
                requests.map((request) => client.simulateContract(request)),
              );
              return sendCalls(config, {
                account: address,
                chainId: contract.chainId,
                forceAtomic: true,
                calls: requests.map(
                  ({ address: to, abi, functionName, args }) => ({
                    to,
                    abi,
                    functionName,
                    args,
                  }),
                ),
              });
            }
          }
        };
        const sent = await send();
        setState({
          kind: "busy",
          tokenId: target,
          label: actionVerb[action.kind],
        });
        const waiting = {
          pollingInterval: contract.chainId === 31337 ? 250 : 3000,
          timeout: 180_000,
        };
        const { status } =
          typeof sent === "string"
            ? await client.waitForTransactionReceipt({ hash: sent, ...waiting })
            : await waitForCallsStatus(config, { id: sent.id, ...waiting });
        if (status !== "success")
          throw new Error(
            "The transaction reverted and nothing changed. Refresh and try again.",
          );
        setState({ kind: "idle" });
        setVersion((current) => current + 1);
        onConfirmed?.();
        onChanged();
      } catch (error) {
        setState({
          kind: "failed",
          tokenId: target,
          message: actionError(error),
        });
      } finally {
        lock.current = false;
      }
    },
    [
      address,
      config,
      contract,
      onChanged,
      switchChainAsync,
      writeContractAsync,
    ],
  );

  return (
    <MyWarriors
      key={address}
      {...props}
      address={address ?? null}
      onConnect={() => openConnectModal?.()}
      actions={{
        state,
        run: (action, onConfirmed) => void run(action, onConfirmed),
        lookup: setLookup,
        tokenId: lookup,
        holdings: !available.size && loading ? null : [...available.values()],
        batch:
          atomic === "supported" || atomic === "ready" ? atomic : undefined,
        holdingsFailed: !!(holdings?.failed || delegated?.failed),
        checkingDelegates: !lookup && !delegated,
        refresh: () => setVersion((current) => current + 1),
      }}
    />
  );
};

// Reuse the navbar's wallet connection without starting another sign-in.
const MyWarriorsWallet = (props: Props) => (
  <Web3Provider synchronizeSession={false} authenticate={false}>
    <Connected {...props} />
  </Web3Provider>
);

export default MyWarriorsWallet;
