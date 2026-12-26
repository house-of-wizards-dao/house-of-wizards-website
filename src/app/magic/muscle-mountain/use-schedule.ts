"use client";

import { useQuery } from "@tanstack/react-query";
import type { Schedule } from "@/lib/muscle-mountain/gate";

export const useSchedule = () =>
  useQuery({
    queryKey: ["mountain-schedule"],
    queryFn: async (): Promise<Schedule | null> => {
      const response = await fetch("/api/muscle-mountain/live?summary=1");
      if (!response.ok) throw new Error("Schedule unavailable");
      return response.json();
    },
    staleTime: 10000,
    refetchInterval: 30000,
  });
