import "server-only";
import {
  getAddress,
  parseAbi,
  parseAbiItem,
  zeroHash,
  type Address,
} from "viem";
import { fetchNFTsForWallets } from "@/lib/opensea-nfts";
import { muscleMountainAbi } from "./abi";
import { clientFor, findTarget, warrior, type Target } from "./live";
import type { EntryPermission, WalletWarrior } from "./warriors";

const transfer = parseAbiItem(
  "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)",
);

// Warriors the wallet may have been sent. On the local demo chain the mock
// collection's transfer log is small enough to read whole; on mainnet the
// marketplace index answers, and may be a few minutes stale.
const candidates = async (
  target: Target,
  warriors: Address,
  owner: Address,
): Promise<bigint[]> => {
  if (target.source === "local") {
    const logs = await clientFor(target).getLogs({
      address: warriors,
      event: transfer,
      args: { to: owner },
      fromBlock: 0n,
    });
    return [
      ...new Set(
        logs.flatMap((log) =>
          log.args.tokenId === undefined ? [] : [log.args.tokenId],
        ),
      ),
    ];
  }
  const byWallet = await fetchNFTsForWallets([owner]);
  const nfts =
    byWallet.get(owner.toLowerCase())?.get(warriors.toLowerCase()) ?? [];
  return nfts.flatMap((nft) =>
    /^\d+$/.test(nft.identifier) ? [BigInt(nft.identifier)] : [],
  );
};

const delegateV1 = parseAbi([
  "function getDelegationsByDelegate(address delegate) view returns ((uint8 kind, address vault, address delegate, address collection, uint256 tokenId)[])",
]);
const delegateV2 = parseAbi([
  "function getIncomingDelegations(address to) view returns ((uint8 kind, address to, address vault, bytes32 rights, address collection, uint256 tokenId, uint256 amount)[])",
]);
const tokenApproval = parseAbiItem(
  "event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId)",
);
const operatorApproval = parseAbiItem(
  "event ApprovalForAll(address indexed owner, address indexed operator, bool approved)",
);

// Marketplace contracts are approved by thousands of holders, and anyone can
// delegate to any address. Bound the lookups one request can cause.
const MAX_VAULTS = 10;
const MAX_DELEGATED = 300;

// Registry grants and approval logs are discovery hints. Only entryAccess
// decides what a wallet can do, including after a sale or revocation.
const delegatedCandidates = async (
  target: Target,
  warriors: Address,
  wallet: Address,
) => {
  const client = clientFor(target);
  const contract = { address: target.address, abi: muscleMountainAbi } as const;
  const ids = new Set<bigint>();
  const vaults = new Set<Address>();
  const operatorVaults = new Set<Address>();
  let incomplete = false;
  const discover = async (read: () => Promise<void>) => {
    try {
      await read();
    } catch {
      incomplete = true;
    }
  };
  // Many RPC plans refuse whole-history log queries. That is permanent, so it
  // is not reported as a failed check: the ID lookup covers those approvals.
  const discoverLogs = (read: () => Promise<void>) => read().catch(() => {});
  const addGrant = (grant: {
    kind: number;
    vault: Address;
    collection: Address;
    tokenId: bigint;
  }) => {
    if (grant.kind === 1 || (grant.kind === 2 && grant.collection === warriors))
      vaults.add(grant.vault);
    if (grant.kind === 3 && grant.collection === warriors)
      ids.add(grant.tokenId);
  };
  await Promise.all([
    discover(async () => {
      if (target.source === "local") return;
      const address = await client.readContract({
        ...contract,
        functionName: "DELEGATE_V1",
      });
      const grants = await client.readContract({
        address,
        abi: delegateV1,
        functionName: "getDelegationsByDelegate",
        args: [wallet],
      });
      grants.forEach(addGrant);
    }),
    discover(async () => {
      if (target.source === "local") return;
      const address = await client.readContract({
        ...contract,
        functionName: "DELEGATE_V2",
      });
      const grants = await client.readContract({
        address,
        abi: delegateV2,
        functionName: "getIncomingDelegations",
        args: [wallet],
      });
      for (const grant of grants)
        if (grant.rights === zeroHash) addGrant(grant);
    }),
    discoverLogs(async () => {
      const logs = await client.getLogs({
        address: warriors,
        event: tokenApproval,
        args: { approved: wallet },
        fromBlock: 0n,
        strict: true,
      });
      for (const log of logs) ids.add(log.args.tokenId);
    }),
    discoverLogs(async () => {
      const logs = await client.getLogs({
        address: warriors,
        event: operatorApproval,
        args: { operator: wallet },
        fromBlock: 0n,
        strict: true,
      });
      for (const { args } of logs) {
        if (args.approved) operatorVaults.add(args.owner);
        else operatorVaults.delete(args.owner);
      }
    }),
  ]);
  // Delegate.xyz grants come first: they are the deliberate ones.
  const found = new Set([...vaults, ...operatorVaults]);
  found.delete(wallet);
  const owners = [...found].slice(0, MAX_VAULTS);
  if (found.size > owners.length) incomplete = true;
  for (let i = 0; i < owners.length; i += 4) {
    await Promise.all(
      owners.slice(i, i + 4).map((owner) =>
        discover(async () => {
          for (const id of await candidates(target, warriors, owner))
            ids.add(id);
        }),
      ),
    );
  }
  if (ids.size > MAX_DELEGATED) incomplete = true;
  return { ids: [...ids].slice(0, MAX_DELEGATED), incomplete };
};

// Mirrors EntryAccess and TransferApproval in MuscleMountain.sol.
const permission = ([holder, access, approval]: readonly [
  Address,
  number,
  number,
]): EntryPermission | null => {
  const scope = (["none", "token", "collection"] as const)[approval];
  if (!scope) return null;
  if (access === 1) return { kind: "holder", approval: scope };
  if (access === 2) return { kind: "operator", holder };
  if (access === 3)
    return { kind: "delegate", holder, approved: scope !== "none" };
  return null;
};

export const readWalletWarriors = async (
  wallet: Address,
  tokenId?: bigint,
  delegated = false,
): Promise<{ warriors: WalletWarrior[]; incomplete: boolean }> => {
  const target = await findTarget();
  if (!target) return { warriors: [], incomplete: false };
  const client = clientFor(target);
  const contract = { address: target.address, abi: muscleMountainAbi } as const;
  let ids: bigint[];
  let incomplete = false;
  if (tokenId !== undefined) ids = [tokenId];
  else {
    const collection = getAddress(
      await client.readContract({ ...contract, functionName: "warriors" }),
    );
    if (delegated)
      ({ ids, incomplete } = await delegatedCandidates(
        target,
        collection,
        wallet,
      ));
    else ids = await candidates(target, collection, wallet);
  }
  const warriors: WalletWarrior[] = [];
  for (let i = 0; i < ids.length; i += 20) {
    await Promise.all(
      ids.slice(i, i + 20).map(async (id) => {
        try {
          const entry = permission(
            await client.readContract({
              ...contract,
              functionName: "entryAccess",
              args: [wallet, id],
            }),
          );
          if (
            !entry ||
            (tokenId === undefined && (entry.kind !== "holder") !== delegated)
          )
            return;
          warriors.push({ ...warrior(id), entry });
        } catch {
          incomplete = true;
        }
      }),
    );
  }
  warriors.sort((a, b) => Number(a.tokenId) - Number(b.tokenId));
  return { warriors, incomplete };
};
