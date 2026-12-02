import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import sharp from "sharp";
import { generateStaticImages } from "./generate-static-images.mjs";

test("builds complete, transparent, correctly sized variants and reuses them", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "how-static-images-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "public/img"), { recursive: true });
  const original = await sharp({
    create: {
      width: 500,
      height: 250,
      channels: 4,
      background: { r: 255, g: 0, b: 0, alpha: 0.5 },
    },
  })
    .png()
    .toBuffer();
  // Identical inputs exercise concurrent writes to the same hashed outputs.
  await Promise.all(
    ["test image.png", "duplicate.png"].map((file) =>
      writeFile(join(root, "public/img", file), original),
    ),
  );
  const first = await generateStaticImages(root);
  assert.equal(first.images, 2);
  assert.ok(first.generated > 0);
  const manifestPath = join(root, "src/lib/images/static-manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const entry = manifest["/img/test image.png"];
  assert.equal(Math.max(...entry.widths), 500);
  for (const width of entry.widths) {
    const metadata = await sharp(
      join(root, "public/images/generated", `${entry.hash}-${width}.webp`),
    ).metadata();
    assert.equal(metadata.format, "webp");
    assert.equal(metadata.width, width);
    assert.equal(metadata.height, width / 2);
    assert.equal(metadata.hasAlpha, true);
  }
  assert.equal((await generateStaticImages(root)).generated, 0);
  const changed = await sharp(original)
    .flop()
    .modulate({ brightness: 0.5 })
    .png()
    .toBuffer();
  await writeFile(join(root, "public/img/test image.png"), changed);
  await generateStaticImages(root);
  const updated = JSON.parse(await readFile(manifestPath, "utf8"));
  assert.notEqual(updated["/img/test image.png"].hash, entry.hash);
});

test("preserves animations and game textures, and honors photo orientation", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "how-static-images-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "public/img/forgotten-prison/game"), {
    recursive: true,
  });
  const gif = Buffer.from(
    "R0lGODlhAgACAIEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQACgAAACwAAAAAAgACAAAIBgABCAQQEAAh+QQBCgABACwAAAAAAgACAIEAAP8AAAAAAAAAAAAIBgABCAQQEAA7",
    "base64",
  );
  await writeFile(
    join(root, "public/img/animated.webp"),
    await sharp(gif, { animated: true }).webp().toBuffer(),
  );
  await writeFile(join(root, "public/img/animated.gif"), gif);
  const photo = await sharp({
    create: { width: 640, height: 320, channels: 3, background: "red" },
  })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
  await writeFile(join(root, "public/img/photo.jpg"), photo);
  await writeFile(
    join(root, "public/img/forgotten-prison/game/texture.jpg"),
    photo,
  );
  assert.equal((await generateStaticImages(root)).images, 1);
  const manifest = JSON.parse(
    await readFile(join(root, "src/lib/images/static-manifest.json"), "utf8"),
  );
  assert.deepEqual(Object.keys(manifest), ["/img/photo.jpg"]);
  const entry = manifest["/img/photo.jpg"];
  assert.equal(Math.max(...entry.widths), 320);
  const metadata = await sharp(
    join(root, "public/images/generated", `${entry.hash}-320.webp`),
  ).metadata();
  assert.equal(metadata.width, 320);
  assert.equal(metadata.height, 640);
});
