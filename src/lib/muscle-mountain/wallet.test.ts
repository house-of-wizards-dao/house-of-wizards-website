/** @jest-environment node */
import { getAddress, zeroHash, type Address } from "viem";
import { fetchNFTsForWallets } from "@/lib/opensea-nfts";
import { clientFor, findTarget } from "./live";
import { readWalletWarriors } from "./wallet";

jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("@/lib/opensea-nfts", () => ({ fetchNFTsForWallets: jest.fn() }));
jest.mock("./live", () => ({
  clientFor: jest.fn(),
  findTarget: jest.fn(),
  warrior: (id: bigint) => ({
    tokenId: id.toString(),
    name: `Warrior ${id}`,
    imageUrl: "",
  }),
}));

const address = (n: number) =>
  getAddress(`0x${n.toString(16).padStart(40, "0")}`);
const WALLET = address(0xaa);
const VAULT = address(0xbb);
const WARRIORS = address(0xf2);
const OTHER_COLLECTION = address(0xf3);
const NOBODY = address(0);

type Access = readonly [holder: Address, access: number, approval: number];
type Chain = {
  v1?: object[] | Error;
  v2?: object[] | Error;
  tokenLogs?: object[] | Error;
  operatorLogs?: object[] | Error;
  access?: Record<string, Access>;
  held?: Record<Address, number[]>;
};

const answer = (value: object[] | Error = []) =>
  value instanceof Error ? Promise.reject(value) : Promise.resolve(value);

const chain = (state: Chain) => {
  const readContract = jest.fn(
    ({ functionName, args }: { functionName: string; args?: unknown[] }) => {
      switch (functionName) {
        case "warriors":
          return Promise.resolve(WARRIORS);
        case "DELEGATE_V1":
        case "DELEGATE_V2":
          return Promise.resolve(address(1));
        case "getDelegationsByDelegate":
          return answer(state.v1);
        case "getIncomingDelegations":
          return answer(state.v2);
        case "entryAccess":
          return Promise.resolve(
            state.access?.[String(args?.[1])] ?? [NOBODY, 0, 0],
          );
        default:
          throw new Error(`Unexpected read ${functionName}`);
      }
    },
  );
  const getLogs = jest.fn(({ event }: { event: { name: string } }) =>
    answer(event.name === "Approval" ? state.tokenLogs : state.operatorLogs),
  );
  jest.mocked(findTarget).mockResolvedValue({
    address: address(0xf1),
    source: "mainnet",
  });
  jest
    .mocked(clientFor)
    .mockReturnValue({ readContract, getLogs } as unknown as ReturnType<
      typeof clientFor
    >);
  jest.mocked(fetchNFTsForWallets).mockImplementation(async ([owner]) => {
    const ids = state.held?.[getAddress(owner)] ?? [];
    const nfts = ids.map((id) => ({ identifier: String(id) }));
    return new Map([
      [owner.toLowerCase(), new Map([[WARRIORS.toLowerCase(), nfts]])],
    ]) as unknown as Awaited<ReturnType<typeof fetchNFTsForWallets>>;
  });
};

const grant = (kind: number, overrides: object = {}) => ({
  kind,
  vault: VAULT,
  collection: WARRIORS,
  tokenId: 0n,
  rights: zeroHash,
  ...overrides,
});

afterEach(() => jest.resetAllMocks());

it("lists what the wallet holds, with its approval, and nothing it only operates", async () => {
  chain({
    held: { [WALLET]: [7, 3, 9] },
    access: { 3: [WALLET, 1, 0], 7: [WALLET, 1, 2], 9: [VAULT, 2, 0] },
  });
  const { warriors, incomplete } = await readWalletWarriors(WALLET);
  expect(warriors.map((w) => [w.tokenId, w.entry])).toEqual([
    ["3", { kind: "holder", approval: "none" }],
    ["7", { kind: "holder", approval: "collection" }],
  ]);
  expect(incomplete).toBe(false);
});

it("finds Warriors through wallet, collection and token grants and approvals", async () => {
  const second = address(0xcc);
  const third = address(0xdd);
  chain({
    v1: [grant(1)],
    v2: [grant(2, { vault: second }), grant(3, { tokenId: 30n })],
    tokenLogs: [{ args: { tokenId: 40n } }],
    operatorLogs: [{ args: { owner: third, approved: true } }],
    held: { [VAULT]: [10], [second]: [20], [third]: [50] },
    access: {
      10: [VAULT, 3, 1],
      20: [second, 3, 0],
      30: [VAULT, 3, 2],
      40: [VAULT, 2, 0],
      50: [third, 2, 0],
    },
  });
  const { warriors, incomplete } = await readWalletWarriors(
    WALLET,
    undefined,
    true,
  );
  expect(warriors.map((w) => [w.tokenId, w.entry])).toEqual([
    ["10", { kind: "delegate", holder: VAULT, approved: true }],
    ["20", { kind: "delegate", holder: second, approved: false }],
    ["30", { kind: "delegate", holder: VAULT, approved: true }],
    ["40", { kind: "operator", holder: VAULT }],
    ["50", { kind: "operator", holder: third }],
  ]);
  expect(incomplete).toBe(false);
});

it("ignores grants with limited rights, for other collections, or since revoked", async () => {
  chain({
    v2: [
      grant(1, { rights: `0x${"1".repeat(64)}` }),
      grant(2, { collection: OTHER_COLLECTION }),
      grant(3, { collection: OTHER_COLLECTION, tokenId: 5n }),
    ],
    tokenLogs: [{ args: { tokenId: 6n } }],
    operatorLogs: [
      { args: { owner: VAULT, approved: true } },
      { args: { owner: VAULT, approved: false } },
    ],
    access: { 6: [VAULT, 0, 0] },
  });
  expect(await readWalletWarriors(WALLET, undefined, true)).toEqual({
    warriors: [],
    incomplete: false,
  });
  expect(fetchNFTsForWallets).not.toHaveBeenCalled();
});

it("raises no warning when the RPC plan refuses log history, but does when a registry fails", async () => {
  const refused = new Error("up to a 10 block range");
  chain({ tokenLogs: refused, operatorLogs: refused });
  expect(await readWalletWarriors(WALLET, undefined, true)).toEqual({
    warriors: [],
    incomplete: false,
  });
  chain({ v1: new Error("timeout") });
  expect(await readWalletWarriors(WALLET, undefined, true)).toEqual({
    warriors: [],
    incomplete: true,
  });
});

it("bounds the lookups for a marketplace that thousands of holders approved", async () => {
  chain({
    v2: [grant(1)],
    operatorLogs: Array.from({ length: 5000 }, (_, i) => ({
      args: { owner: address(0x1000 + i), approved: true },
    })),
    held: { [VAULT]: [10] },
    access: { 10: [VAULT, 3, 1] },
  });
  const { warriors, incomplete } = await readWalletWarriors(
    WALLET,
    undefined,
    true,
  );
  expect(jest.mocked(fetchNFTsForWallets).mock.calls.length).toBe(10);
  // The deliberate Delegate.xyz grant is never crowded out.
  expect(warriors.map((w) => w.tokenId)).toEqual(["10"]);
  expect(incomplete).toBe(true);
});

it("looks up one ID by any route the wallet has", async () => {
  chain({ access: { 8: [VAULT, 3, 0] } });
  const { warriors } = await readWalletWarriors(WALLET, 8n);
  expect(warriors[0]?.entry).toEqual({
    kind: "delegate",
    holder: VAULT,
    approved: false,
  });
  expect(fetchNFTsForWallets).not.toHaveBeenCalled();
});
