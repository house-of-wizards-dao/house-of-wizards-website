/** @jest-environment node */
import { NextRequest } from "next/server";
import sharp from "sharp";
import { POST } from "./route";

jest.mock("@/lib/cms-auth", () => ({
  requireCMSUser: async () => ({ user: { id: "editor" } }),
  isAuthError: () => false,
}));
jest.mock("@/lib/logger", () => ({
  logger: { warn: jest.fn(), error: jest.fn() },
}));
const mockUpload = jest.fn();
jest.mock("@/lib/supabase", () => ({
  getSupabaseClient: () => ({
    storage: {
      from: () => ({
        upload: mockUpload,
        getPublicUrl: (path: string) => ({
          data: { publicUrl: `https://storage.example/${path}` },
        }),
      }),
    },
  }),
}));

beforeEach(() => {
  mockUpload
    .mockReset()
    .mockImplementation(async (path: string) => ({ data: { path } }));
});

const send = async (bytes: Buffer, type = "image/png") => {
  const body = new FormData();
  body.append("file", new Blob([new Uint8Array(bytes)], { type }), "test.png");
  const response = await POST(
    new NextRequest("https://example.com/api/cms/upload", {
      method: "POST",
      body,
    }),
  );
  expect(response.status).toBe(200);
  return response.json();
};

const png = () =>
  sharp({
    create: { width: 2400, height: 900, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();

it("keeps the original and embeds a smaller Supabase WebP in CMS markdown", async () => {
  const original = await png();
  const result = await send(original);
  expect(mockUpload.mock.calls[0][1]).toEqual(original);
  const [path, web, options] = mockUpload.mock.calls[1];
  expect(path).toBe(`${result.path}.web.webp`);
  expect(options.contentType).toBe("image/webp");
  expect(web.length).toBeLessThan(original.length);
  expect(await sharp(web).metadata()).toMatchObject({
    format: "webp",
    width: 1600,
    height: 600,
  });
  expect(result.displayUrl).toBe(`${result.url}.web.webp`);
  expect(result.markdown).toBe(`![test.png](${result.displayUrl})`);
});

it("falls back to the original when the extra upload fails", async () => {
  mockUpload
    .mockResolvedValueOnce({ data: { path: "original.png" } })
    .mockResolvedValueOnce({ error: new Error("storage unavailable") });
  const result = await send(await png());
  expect(mockUpload).toHaveBeenCalledTimes(2);
  expect(result.markdown).toBe(`![test.png](${result.url})`);
});

it.each(["image/gif", "image/svg+xml", "video/mp4", "audio/mpeg"])(
  "leaves %s untouched",
  async (type) => {
    const result = await send(Buffer.from("media"), type);
    expect(mockUpload).toHaveBeenCalledTimes(1);
    expect(result.markdown).toContain(result.url);
  },
);

it("keeps animated WebP intact", async () => {
  const frames = Buffer.concat([Buffer.alloc(30000), Buffer.alloc(30000, 255)]);
  const animated = await sharp(frames, {
    raw: { width: 100, height: 200, channels: 3, pageHeight: 100 },
  })
    .webp()
    .toBuffer();
  expect((await sharp(animated).metadata()).pages).toBe(2);
  const result = await send(animated, "image/webp");
  expect(mockUpload).toHaveBeenCalledTimes(1);
  expect(result.displayUrl).toBe(result.url);
});
