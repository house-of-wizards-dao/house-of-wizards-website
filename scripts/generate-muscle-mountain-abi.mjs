import { readFile, writeFile, mkdir } from "node:fs/promises";
import { format } from "prettier";

// Run `forge build` in contracts/muscle-mountain first.
const root = new URL("../", import.meta.url);
const artifact = JSON.parse(
  await readFile(
    new URL(
      "contracts/muscle-mountain/out/MuscleMountain.sol/MuscleMountain.json",
      root,
    ),
    "utf8",
  ),
);
await mkdir(new URL("src/lib/muscle-mountain/", root), { recursive: true });
await writeFile(
  new URL("src/lib/muscle-mountain/abi.ts", root),
  await format(
    `// Generated from MuscleMountain.sol by scripts/generate-muscle-mountain-abi.mjs.\nexport const muscleMountainAbi = ${JSON.stringify(artifact.abi, null, 2)} as const;\n`,
    { parser: "typescript" },
  ),
);
