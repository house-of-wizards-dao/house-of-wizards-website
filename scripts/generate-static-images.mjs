import { createHash, randomUUID } from "node:crypto";
import {
  access,
  mkdir,
  readFile,
  readdir,
  rename,
  writeFile,
} from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import settings from "../src/config/image-sizes.json" with { type: "json" };

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const widths = [...settings.imageSizes, ...settings.deviceSizes].sort(
  (a, b) => a - b,
);
// Include encoder settings and version so changed output gets a new immutable URL.
const recipe = JSON.stringify({
  version: 1,
  ...settings,
  sharp: sharp.versions,
});

const exists = async (path) => {
  try {
    await access(path);
    return true;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return false;
  }
};

const writeAtomic = async (path, contents) => {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  await writeFile(temporary, contents);
  await rename(temporary, path);
};

export const generateStaticImages = async (root = projectRoot) => {
  const sourceDirectory = join(root, "public/img");
  const outputDirectory = join(root, "public/images/generated");
  const manifestPath = join(root, "src/lib/images/static-manifest.json");
  const files = (await readdir(sourceDirectory, { recursive: true }))
    .filter((file) => /\.(png|jpe?g|webp|avif)$/i.test(file))
    // Game textures and sprite sheets must retain their exact pixels and layout.
    .filter((file) => !file.startsWith("forgotten-prison/game/"))
    .sort();
  const entries = [];
  let generated = 0;
  let cursor = 0;

  const worker = async () => {
    while (cursor < files.length) {
      const file = files[cursor++];
      const bytes = await readFile(join(sourceDirectory, file));
      const metadata = await sharp(bytes, {
        limitInputPixels: 80_000_000,
      }).metadata();
      // Keep animations as originals instead of accidentally flattening them.
      if ((metadata.pages ?? 1) > 1) continue;
      const width = metadata.autoOrient?.width ?? metadata.width;
      if (!width) throw new Error(`Missing image width: ${file}`);
      const sizes = [...new Set(widths.map((size) => Math.min(size, width)))];
      const hash = createHash("sha256")
        .update(recipe)
        .update(bytes)
        .digest("hex")
        .slice(0, 20);
      for (const size of sizes) {
        const output = join(outputDirectory, `${hash}-${size}.webp`);
        if (await exists(output)) continue;
        const optimized = await sharp(bytes, { limitInputPixels: 80_000_000 })
          .rotate()
          .resize({ width: size, withoutEnlargement: true })
          .webp({ quality: settings.quality })
          .toBuffer();
        await writeAtomic(output, optimized);
        generated++;
      }
      entries.push([`/img/${file}`, { hash, widths: sizes }]);
    }
  };
  // Bound memory and CPU use on the deployment build machine.
  await Promise.all(Array.from({ length: 2 }, worker));
  const manifest = Object.fromEntries(
    entries.sort(([a], [b]) => a.localeCompare(b, "en")),
  );
  const serialized = `${JSON.stringify(manifest, null, 2)}\n`;
  if (
    !(await exists(manifestPath)) ||
    (await readFile(manifestPath, "utf8")) !== serialized
  ) {
    await writeAtomic(manifestPath, serialized);
  }
  return { images: entries.length, generated };
};

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const result = await generateStaticImages();
  console.log(
    `Static images: ${result.images} sources, ${result.generated} new WebP files.`,
  );
}
