import { act, render, screen, waitFor } from "@testing-library/react";
import { EmbeddedTweet } from "./EmbeddedTweet";

afterEach(() => {
  delete window.twttr;
});

it("shares the widget script and keeps direct links when it is blocked", async () => {
  render(
    <>
      <EmbeddedTweet id="123" />
      <EmbeddedTweet id="456" />
    </>,
  );
  const scripts = document.querySelectorAll(
    'script[src="https://platform.x.com/widgets.js"]',
  );
  expect(scripts).toHaveLength(1);
  await act(async () => {
    scripts[0].dispatchEvent(new Event("error"));
  });
  expect(screen.getAllByRole("link")).toHaveLength(2);
  expect(screen.getAllByRole("link")[0]).toHaveAttribute(
    "href",
    "https://x.com/i/status/123",
  );
});

it("replaces the link only after X renders a post", async () => {
  const createTweet = jest.fn(async (id: string, target: HTMLElement) => {
    const post = document.createElement("iframe");
    post.title = id;
    target.append(post);
    return post;
  });
  window.twttr = { widgets: { createTweet } };
  render(<EmbeddedTweet id="123" />);
  expect(await screen.findByTitle("123")).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole("link")).toBeNull());
  expect(createTweet).toHaveBeenCalledWith(
    "123",
    expect.any(HTMLElement),
    expect.objectContaining({ dnt: true, theme: "dark" }),
  );
});

it.each(["rejected", "missing"])(
  "leaves a link for a %s post",
  async (reason) => {
    const createTweet = jest.fn(async () => {
      if (reason === "rejected") throw new Error("Forbidden");
      return undefined;
    });
    window.twttr = { widgets: { createTweet } };
    render(<EmbeddedTweet id="123" />);
    await waitFor(() => expect(createTweet).toHaveBeenCalled());
    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      "https://x.com/i/status/123",
    );
  },
);
