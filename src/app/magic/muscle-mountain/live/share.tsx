"use client";
import { useState } from "react";
import { pixel } from "../pixel";

export const seasonLink = (id: number, archive = false) =>
  `?season=${id}${archive ? "&archive=1" : ""}`;
export const fightLink = (base: string, round: number, index: number) =>
  `${base}&fight=${round}-${index}`;
export const CopyLink = ({ href, label }: { href: string; label: string }) => {
  const [copied, setCopied] = useState<string | null>(null);
  const [fallback, setFallback] = useState("");
  return (
    <>
      <button
        className={pixel.button}
        type="button"
        onClick={async () => {
          const url = new URL(href, window.location.href).href;
          try {
            await navigator.clipboard.writeText(url);
            setCopied(href);
            setFallback("");
          } catch {
            setFallback(url);
          }
        }}
      >
        {copied === href ? "Link copied" : label}
      </button>
      {fallback && fallback.endsWith(href) && (
        <input
          aria-label="Share this address"
          className="w-full min-w-0 p-1 text-sm"
          readOnly
          onFocus={(e) => e.currentTarget.select()}
          value={fallback}
        />
      )}
    </>
  );
};
