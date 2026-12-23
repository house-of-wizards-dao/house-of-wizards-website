import { EmbeddedTweet } from "./EmbeddedTweet";

type EmbeddedTweetsProps = {
  ids: string[];
};

export const EmbeddedTweets = ({ ids }: EmbeddedTweetsProps) => (
  <>
    {ids.map((id) => (
      <EmbeddedTweet key={id} id={id} />
    ))}
  </>
);
