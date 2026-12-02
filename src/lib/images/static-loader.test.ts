import staticImageLoader from "./static-loader";

describe("static image selection", () => {
  it("chooses an available size without ever upscaling the banner", () => {
    expect(
      staticImageLoader({ src: "/img/merlin_last_supper.png", width: 600 }),
    ).toMatch(/-640\.webp$/);
    expect(
      staticImageLoader({ src: "/img/merlin_last_supper.png", width: 3840 }),
    ).toMatch(/-1600\.webp$/);
  });

  it("accepts encoded local filenames", () => {
    expect(
      staticImageLoader({
        src: "/img/talent/Tania%20del%20Rio.png",
        width: 128,
      }),
    ).toMatch(/^\/images\/generated\//);
  });

  it.each([
    "https://pbs.twimg.com/media/photo?format=jpg&name=small",
    "https://nfts.forgottenrunes.com/ipfs/token.png",
    "/img/tulip.gif",
    "/img/unknown.png",
    "/img/%invalid.png",
  ])("leaves unsupported sources unchanged: %s", (src) => {
    expect(staticImageLoader({ src, width: 640 })).toBe(src);
  });
});
