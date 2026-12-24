"use client";

import dynamic from "next/dynamic";

// The wallet stack loads in the browser only, like the prison's bidding.
export const MyWarriorsEntry = dynamic(() => import("./my-warriors-wallet"), {
  ssr: false,
  loading: () => null,
});
