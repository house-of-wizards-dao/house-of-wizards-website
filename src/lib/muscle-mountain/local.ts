// Local demo chain for the live bracket: a plain Anvil node (no mainnet fork)
// running mock Warriors, a mock VRF coordinator, a mock prison and the real
// tournament contract. Used only in development.
import { readFile, rename, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

export const LOCAL_MOUNTAIN_RPC = "http://127.0.0.1:8546";
export const LOCAL_MOUNTAIN_CHAIN_ID = 31337;

const address = z.string().regex(/^0x[\da-fA-F]{40}$/);
const deploymentSchema = z.object({
  mountain: address,
  warriors: address,
  coordinator: address,
  prison: address,
});
export type LocalMountainDeployment = z.infer<typeof deploymentSchema>;

export const localDeploymentPath = path.join(
  process.cwd(),
  ".local/muscle-mountain.json",
);

export const saveLocalDeployment = async (
  deployment: LocalMountainDeployment,
) => {
  await mkdir(path.dirname(localDeploymentPath), { recursive: true });
  await writeFile(
    `${localDeploymentPath}.tmp`,
    JSON.stringify(deployment, null, 2),
  );
  await rename(`${localDeploymentPath}.tmp`, localDeploymentPath);
};

export const loadLocalDeployment = async () =>
  deploymentSchema.parse(
    JSON.parse(await readFile(localDeploymentPath, "utf8")) as unknown,
  );
