"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { gateMessage, type Schedule } from "@/lib/muscle-mountain/gate";
import { PROPOSED_ODDS } from "@/lib/muscle-mountain/bracket";
import { Ledges } from "./ledges";

const useSchedule = () =>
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

export const ScheduleLink = () => {
  const { data, isError } = useSchedule();
  const message = data && gateMessage(data, data.chainTime);
  return (
    <>
      <p className="mt-4 text-sm text-[#ffd27a]">
        {isError
          ? "Couldn’t check the schedule. Try again shortly."
          : message
            ? message.detail
            : data === null
              ? "The climb hasn’t been scheduled yet."
              : "Checking the gate…"}
      </p>
      <Link
        href="/magic/muscle-mountain/live"
        className="mt-4 inline-block bg-[#ff5a3c] px-6 py-3 text-sm font-extrabold uppercase tracking-wide text-[#120a0d] hover:bg-[#ff7a5c]"
      >
        {message?.live &&
        data?.status === "signup" &&
        (!data.signupEnd || data.chainTime < data.signupEnd)
          ? "Enter a Warrior"
          : data?.status === "finished"
            ? "Visit the Chronicle"
            : data?.status === "aborted"
              ? "Claim a Warrior"
              : message?.live
                ? "Watch the climb live"
                : "Visit base camp"}
      </Link>
    </>
  );
};

export const ScheduleOdds = ({ intro }: { intro: string }) => {
  const { data } = useSchedule();
  return (
    <Ledges
      odds={data?.odds ?? PROPOSED_ODDS}
      scheduled={!!data}
      intro={intro}
    />
  );
};
