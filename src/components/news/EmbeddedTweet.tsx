import { getTweet } from "react-tweet/api";
import { TweetNotFound } from "react-tweet";
import "react-tweet/theme.css";

import { logger } from "@/lib/logger";
import { normalizeTweet } from "@/lib/twitter/normalize-tweet";

import { TweetEmbed } from "./TweetEmbed";

type EmbeddedTweetProps = {
  id: string;
};

export const EmbeddedTweet = async ({ id }: EmbeddedTweetProps) => {
  let raw;
  try {
    raw = await getTweet(id, { signal: AbortSignal.timeout(8000) });
  } catch (error) {
    logger.warn("Could not load X post", {
      id,
      reason: error instanceof Error ? error.message : "Request failed",
    });
    return (
      <a
        href={`https://x.com/i/status/${id}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-brand-400 hover:underline"
      >
        View post on X
      </a>
    );
  }

  if (!raw || raw.__typename !== "Tweet") {
    return <TweetNotFound />;
  }

  return (
    <div className="rounded-xl overflow-hidden [&>div]:!max-w-full [&_.react-tweet-theme]:!max-w-full">
      <TweetEmbed tweet={normalizeTweet(raw)} />
    </div>
  );
};
