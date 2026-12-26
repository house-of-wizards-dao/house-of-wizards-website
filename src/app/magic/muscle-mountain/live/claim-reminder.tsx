"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import type {
  LiveEvent,
  LiveSnapshot,
  LiveStatus,
} from "@/lib/muscle-mountain/live-types";
import {
  hasPersistedWalletConnection,
  walletConnectionChanged,
} from "@/lib/wallet-storage";
import { useSchedule } from "../use-schedule";

// Visitors without a wallet never download the wallet stack for this.
const ClaimBannerWallet = dynamic(() => import("./claim-banner-wallet"), {
  ssr: false,
  loading: () => null,
});

const subscribeWallet = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  window.addEventListener(walletConnectionChanged, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(walletConnectionChanged, onChange);
  };
};

const useReturningWallet = () =>
  useSyncExternalStore(
    subscribeWallet,
    hasPersistedWalletConnection,
    () => false,
  );

// Nothing can be claimed until the first fights settle or the event stops.
const canHaveClaims = (status: LiveStatus | undefined) =>
  status === "running" || status === "finished" || status === "aborted";

// For the live page, which already follows the event.
export const LiveClaimReminder = ({ event }: { event: LiveEvent }) => {
  const returning = useReturningWallet();
  return returning && canHaveClaims(event.status) ? (
    <ClaimBannerWallet event={event} />
  ) : null;
};

// For pages that don't: reads the current event only for a returning wallet.
export const ClaimReminder = () => {
  const returning = useReturningWallet();
  const { data: schedule } = useSchedule();
  const { data: event } = useQuery({
    queryKey: ["mountain-claims"],
    queryFn: async (): Promise<LiveSnapshot> => {
      const response = await fetch("/api/muscle-mountain/live");
      if (!response.ok) throw new Error("Claims unavailable");
      return response.json();
    },
    enabled: returning && canHaveClaims(schedule?.status),
    staleTime: 10_000,
    refetchInterval: 60_000,
  });
  return returning && event && event.status !== "unscheduled" ? (
    <ClaimBannerWallet event={event} news />
  ) : null;
};
