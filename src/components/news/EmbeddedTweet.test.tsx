import { render, screen } from "@testing-library/react";
import { getTweet } from "react-tweet/api";
import { EmbeddedTweet } from "./EmbeddedTweet";

jest.mock("@/lib/logger", () => ({ logger: { warn: jest.fn() } }));
jest.mock("react-tweet/api", () => ({ getTweet: jest.fn() }));
jest.mock("react-tweet", () => ({
  TweetNotFound: () => <span>Missing post</span>,
}));
jest.mock("./TweetEmbed", () => ({
  TweetEmbed: () => <span>Embedded post</span>,
}));

it("keeps a direct link when X rejects a request during prerendering", async () => {
  jest
    .mocked(getTweet)
    .mockRejectedValueOnce(
      Object.assign(new Error("Forbidden."), { status: 403 }),
    );
  render(await EmbeddedTweet({ id: "123" }));
  expect(getTweet).toHaveBeenCalled();
  expect(screen.getByRole("link", { name: "View post on X" })).toHaveAttribute(
    "href",
    "https://x.com/i/status/123",
  );
});

it("preserves the missing post state for deleted posts", async () => {
  jest.mocked(getTweet).mockResolvedValueOnce(undefined);
  render(await EmbeddedTweet({ id: "456" }));
  expect(screen.getByText("Missing post")).toBeInTheDocument();
});
