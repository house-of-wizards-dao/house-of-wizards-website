import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { PROPOSED_ODDS } from "@/lib/muscle-mountain/bracket";
import { liveBracket } from "@/lib/muscle-mountain/live-bracket";
import type { LiveEntrant, LiveEvent } from "@/lib/muscle-mountain/live-types";
import { MyWarriors, type Actions } from "./my-warriors";

const MINE = "0x00000000000000000000000000000000000000AA";
const THEIRS = "0x00000000000000000000000000000000000000bb";

const entrants: LiveEntrant[] = Array.from({ length: 8 }, (_, index) => ({
  tokenId: String(index),
  name: `Warrior ${index}`,
  imageUrl: "",
  owner: index < 2 ? MINE.toLowerCase() : THEIRS,
  status: "entered",
  roundOut: 0,
}));

const event = (overrides: Partial<LiveEvent>): LiveEvent => ({
  status: "running",
  source: "local",
  contract: {
    chainId: 31337,
    mountain: "0x00000000000000000000000000000000000000f1",
    warriors: "0x00000000000000000000000000000000000000f2",
  },
  chainTime: 0,
  seasonId: 1,
  signupStart: 0,
  signupEnd: 0,
  nextRoundAt: 3600,
  minEntrants: 2,
  odds: PROPOSED_ODDS,
  round: 1,
  totalRounds: 3,
  bracketSize: 8,
  byes: 0,
  cursor: 0,
  randomnessReady: false,
  fallen: 0,
  imprisoned: 0,
  entrants,
  seedWord: "7",
  roundWords: [],
  ...overrides,
});

const show = (e: LiveEvent, address: string | null, onWatch = jest.fn()) =>
  render(
    <MyWarriors
      event={e}
      bracket={liveBracket(e)}
      chainNow={0}
      address={address}
      onConnect={jest.fn()}
      onWatch={onWatch}
      onSelect={jest.fn()}
    />,
  );

beforeEach(() => window.localStorage.clear());

it("asks a visitor without a wallet to connect", () => {
  const onConnect = jest.fn();
  render(
    <MyWarriors
      event={event({})}
      bracket={null}
      chainNow={0}
      address={null}
      onConnect={onConnect}
      onWatch={jest.fn()}
      onSelect={jest.fn()}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Connect wallet" }));
  expect(onConnect).toHaveBeenCalled();
});

it("shows only the wallet's own Warriors with their next fight", () => {
  show(event({}), MINE);
  const panel = screen.getByRole("region", { name: "My Warriors" });
  const rows = within(panel).getAllByRole("listitem");
  expect(rows).toHaveLength(2);
  expect(panel).not.toHaveTextContent("Warrior 5 #5");
  expect(rows[0]).toHaveTextContent("Quarterfinals vs");
  expect(rows[0]).toHaveTextContent("Fights in 01:00:00.");
  expect(rows[0]).toHaveTextContent("If they lose:");
});

it("tells a wallet with no entrants so", () => {
  show(event({}), "0x00000000000000000000000000000000000000cc");
  expect(
    screen.getByText("None of this wallet's Warriors are on the mountain."),
  ).toBeInTheDocument();
});

it("recaps fights settled since the last visit and replays them", () => {
  const before = event({});
  const { unmount } = show(before, MINE);
  // First visit records what is known and recaps nothing.
  expect(screen.queryByText("While you were away")).not.toBeInTheDocument();
  unmount();

  const onWatch = jest.fn();
  show(event({ round: 2, roundWords: ["11"] }), MINE, onWatch);
  expect(screen.getAllByRole("link", { name: /Watch Warrior/ })).toHaveLength(
    2,
  );
  expect(screen.queryByText(/beat Warrior/)).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Show results and claims" }),
  );
  const recap = screen.getByText("While you were away").parentElement;
  if (!recap) throw new Error("no recap");
  expect(within(recap).getAllByRole("listitem")).toHaveLength(2);
  fireEvent.click(within(recap).getAllByRole("button", { name: "Watch" })[0]);
  expect(onWatch).toHaveBeenCalledWith(expect.objectContaining({ round: 1 }));
  fireEvent.click(within(recap).getByRole("button", { name: "Got it" }));
  expect(screen.queryByText("While you were away")).not.toBeInTheDocument();
});

const withActions = (
  e: LiveEvent,
  actions: Partial<Actions> = {},
  chainNow = 0,
) => {
  const run = jest.fn();
  render(
    <MyWarriors
      event={e}
      bracket={e.status === "signup" ? null : liveBracket(e)}
      chainNow={chainNow}
      address={MINE}
      onConnect={jest.fn()}
      onWatch={jest.fn()}
      onSelect={jest.fn()}
      actions={{
        state: { kind: "idle" },
        run,
        holdings: [],
        holdingsFailed: false,
        ...actions,
      }}
    />,
  );
  return run;
};

const signup = event({
  status: "signup",
  signupEnd: 100,
  seedWord: null,
  bracketSize: 0,
  totalRounds: 0,
});

const liveSignup: LiveEvent = {
  ...signup,
  source: "mainnet",
  contract: { ...signup.contract, chainId: 1 },
};

it("offers one share action per confirmed entry, never for holdings or a pending transaction", () => {
  const run = withActions(liveSignup, {
    holdings: [{ tokenId: "42", name: "Sir Lift-a-lot", imageUrl: "" }],
    state: { kind: "busy", tokenId: "0", label: "Entering" },
  });
  const share = screen.getByRole("button", { name: "Share entry" });
  expect(share.closest("li")).toHaveTextContent("Warrior 1 #1");
  expect(share.closest("li")).toHaveTextContent("You’re in!");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(run).not.toHaveBeenCalled();
  cleanup();
  withActions(liveSignup);
  expect(screen.getAllByText("Share entry")).toHaveLength(2);
});

it("keeps official sharing out of local, aborted and withdrawn entries", () => {
  for (const e of [
    signup,
    { ...liveSignup, status: "aborted" as const },
    { ...liveSignup, entrants: entrants.slice(2) },
    {
      ...liveSignup,
      entrants: entrants.map((w) => ({ ...w, status: "returned" as const })),
    },
  ]) {
    withActions(e);
    expect(screen.queryByText("Share entry")).toBeNull();
    cleanup();
  }
});

it("offers the wallet's free Warriors for entry during sign-up", () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  const run = withActions(signup, {
    holdings: [
      { tokenId: "1", name: "Warrior 1", imageUrl: "" },
      { tokenId: "42", name: "Sir Lift-a-lot", imageUrl: "" },
    ],
  });
  // Warrior 1 is already entered, so only the other is offered.
  const panel = screen.getByText("Send a Warrior up").parentElement;
  if (!panel) throw new Error("No entry panel");
  expect(within(panel).queryByText("Warrior 1")).not.toBeInTheDocument();
  fireEvent.click(
    within(
      within(panel).getByRole("listitem", { name: "Sir Lift-a-lot" }),
    ).getByRole("button", { name: "Enter" }),
  );
  expect(run).not.toHaveBeenCalled();
  const dialog = screen.getByRole("dialog");
  expect(dialog).toHaveTextContent("permanently burn");
  expect(dialog).toHaveTextContent("someone else can win them");
  expect(dialog).toHaveTextContent("return here with this wallet");
  const confirm = within(dialog).getByRole("button", {
    name: "Confirm entry in wallet",
  });
  expect(confirm).toBeDisabled();
  fireEvent.click(within(dialog).getByRole("checkbox"));
  fireEvent.click(confirm);
  expect(run).toHaveBeenCalledWith({ kind: "enter", tokenId: "42" });
});

it("removes sharing as soon as a withdrawal confirms, even with a cached roster", () => {
  const run = jest.fn<ReturnType<Actions["run"]>, Parameters<Actions["run"]>>(
    (_, onConfirmed) => onConfirmed?.(),
  );
  withActions({ ...liveSignup, signupEnd: 0 }, { run });
  fireEvent.click(screen.getAllByRole("button", { name: "Withdraw" })[0]);
  expect(run).toHaveBeenCalledWith(
    { kind: "withdraw", tokenId: "0" },
    expect.any(Function),
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "Warrior 0 has withdrawn",
  );
  expect(screen.getByText("Share entry").closest("li")).toHaveTextContent(
    "Warrior 1 #1",
  );
});

it("locks entries in once the countdown starts but keeps taking new ones", () => {
  withActions({ ...signup, signupEnd: 0 });
  expect(screen.getAllByRole("button", { name: "Withdraw" })).toHaveLength(2);
  cleanup();
  withActions(signup);
  expect(screen.queryByRole("button", { name: "Withdraw" })).toBeNull();
  expect(screen.getByText("Send a Warrior up").parentElement).toHaveTextContent(
    "every entry is final",
  );
});

it("warns in the entry review when the entry can’t be undone", () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  const holdings = [{ tokenId: "42", name: "Sir Lift-a-lot", imageUrl: "" }];
  const review = (overrides: Partial<LiveEvent>) => {
    withActions({ ...signup, ...overrides }, { holdings });
    fireEvent.click(screen.getByRole("button", { name: "Enter" }));
    const text = screen.getByRole("dialog").textContent;
    cleanup();
    return text;
  };
  expect(review({ signupEnd: 0, minEntrants: 32 })).toContain(
    "only until 32 Warriors have entered",
  );
  expect(review({ signupEnd: 0, minEntrants: entrants.length + 1 })).toContain(
    "locks in everyone already entered",
  );
  expect(review({ signupEnd: 100 })).toContain("this entry is final");
});

describe("entering for someone else", () => {
  const OWNER = "0x1234000000000000000000000000000000005678";
  const base = { tokenId: "42", name: "Sir Lift-a-lot", imageUrl: "" };
  const open = { ...signup, signupEnd: 0, minEntrants: 32 };

  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function () {
      this.removeAttribute("open");
    };
  });

  const confirm = (name: string) => {
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("checkbox"));
    fireEvent.click(within(dialog).getByRole("button", { name }));
  };

  it("sends a delegate through enterFor and says who can claim", () => {
    const run = withActions(open, {
      holdings: [
        { ...base, entry: { kind: "delegate", holder: OWNER, approved: true } },
      ],
    });
    fireEvent.click(screen.getByRole("button", { name: "Enter for owner" }));
    expect(screen.getByRole("dialog")).toHaveTextContent(
      `Entering for ${OWNER}. Only that owner can withdraw or claim`,
    );
    expect(screen.getByRole("dialog")).not.toHaveTextContent(
      "return here with this wallet",
    );
    confirm("Confirm entry in wallet");
    expect(run).toHaveBeenCalledWith(
      { kind: "enterFor", tokenId: "42", holder: OWNER, seasonId: 1 },
      expect.any(Function),
    );
    expect(screen.queryByText(/is entered for/)).toBeNull();
    act(() => run.mock.calls[0][1]());
    expect(screen.getByRole("status")).toHaveTextContent(
      "Sir Lift-a-lot is entered for 0x1234…5678.",
    );
  });

  it("sends an approved operator through a direct transfer from the owner", () => {
    const run = withActions(open, {
      holdings: [{ ...base, entry: { kind: "operator", holder: OWNER } }],
    });
    fireEvent.click(screen.getByRole("button", { name: "Enter for owner" }));
    confirm("Confirm entry in wallet");
    expect(run).toHaveBeenCalledWith(
      { kind: "enter", tokenId: "42", holder: OWNER },
      expect.any(Function),
    );
  });

  it("offers no entry until the owner approves the tournament", () => {
    withActions(open, {
      holdings: [
        {
          ...base,
          entry: { kind: "delegate", holder: OWNER, approved: false },
        },
      ],
    });
    expect(screen.queryByRole("button", { name: /^Enter/ })).toBeNull();
    expect(screen.getByText(/owner must approve/)).toBeInTheDocument();
  });

  it("never tells a delegate or approver that a sealed entry can be withdrawn", () => {
    const review = (
      overrides: Partial<LiveEvent>,
      entry: NonNullable<NonNullable<Actions["holdings"]>[number]["entry"]>,
      button: string,
    ) => {
      withActions(
        { ...open, ...overrides },
        { holdings: [{ ...base, entry }] },
      );
      fireEvent.click(screen.getByRole("button", { name: button }));
      const text = screen.getByRole("dialog").textContent;
      cleanup();
      return text;
    };
    const delegate = {
      kind: "delegate",
      holder: OWNER,
      approved: true,
    } as const;
    const holder = { kind: "holder", approval: "none" } as const;
    expect(review({}, delegate, "Enter for owner")).toContain(
      "The owner can withdraw only until 32 Warriors have entered",
    );
    expect(
      review({ minEntrants: entrants.length + 1 }, delegate, "Enter for owner"),
    ).toContain("This entry is final for the owner");
    const sealed = review({ signupEnd: 100 }, delegate, "Enter for owner");
    expect(sealed).toContain("this entry is final: the owner can’t withdraw");
    expect(sealed).not.toContain("can withdraw only until");
    const approving = "Review approval for this Warrior";
    expect(review({}, holder, approving)).toContain(
      "You can withdraw only until 32 Warriors have entered",
    );
    expect(review({ signupEnd: 100 }, holder, approving)).toContain(
      "any entry is final: you can’t withdraw",
    );
  });

  it("approves and revokes one Warrior at a time", () => {
    const run = withActions(open, {
      holdings: [
        { ...base, entry: { kind: "holder", approval: "none" } },
        {
          ...base,
          tokenId: "43",
          entry: { kind: "holder", approval: "token" },
        },
      ],
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Review approval for this Warrior" }),
    );
    expect(run).not.toHaveBeenCalled();
    confirm("Approve this Warrior in wallet");
    expect(run).toHaveBeenLastCalledWith({
      kind: "approveEntry",
      tokenId: "42",
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Revoke tournament approval" }),
    );
    expect(run).toHaveBeenLastCalledWith({
      kind: "revokeEntry",
      tokenId: "43",
    });
  });
});

it("hides entry and pulling out once the gate has closed", () => {
  withActions(signup, {}, 200);
  expect(screen.queryByText("Send a Warrior up")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Withdraw" }),
  ).not.toBeInTheDocument();
});

it("lets a refunded Warrior be claimed back once", () => {
  const run = withActions(
    event({
      status: "aborted",
      entrants: entrants.map((entrant) =>
        entrant.tokenId === "1" ? { ...entrant, status: "returned" } : entrant,
      ),
    }),
  );
  const claims = screen.getAllByRole("button", { name: "Claim back" });
  expect(claims).toHaveLength(1);
  fireEvent.click(claims[0]);
  expect(run).toHaveBeenCalledWith({
    kind: "claim",
    tokenId: "0",
    seasonId: 1,
  });
});

it("shows progress and failures beside the Warrior they belong to", () => {
  withActions(signup, {
    state: {
      kind: "failed",
      tokenId: "0",
      message: "Cancelled in your wallet.",
    },
  });
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Cancelled in your wallet.",
  );
});

it("keeps a refused prisoner claimable with the original season ID", () => {
  const e = event({
    seasonId: 3,
    round: 2,
    roundWords: ["11"],
    odds: {
      death: [0, 0, 0, 0, 0],
      prison: [10000, 10000, 10000, 10000, 10000],
    },
  });
  const loser = liveBracket(e)?.imprisoned[0];
  if (!loser) throw new Error("Expected a loser");
  e.entrants = entrants.map((w) =>
    w.tokenId === loser.tokenId
      ? { ...w, owner: MINE.toLowerCase(), roundOut: 1, status: "freed" }
      : { ...w, owner: THEIRS },
  );
  const run = withActions(e);
  fireEvent.click(screen.getByText("Show results and claims"));
  expect(screen.getByText(/Ready to claim/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Claim back" }));
  expect(run).toHaveBeenCalledWith({
    kind: "claim",
    tokenId: loser.tokenId,
    seasonId: 3,
  });
});

it("never offers refunds for a burned or imprisoned Warrior after an abort", () => {
  withActions(
    event({
      status: "aborted",
      seedWord: null,
      entrants: entrants.map((w, i) => ({
        ...w,
        roundOut: 1,
        status: i === 0 ? "fallen" : "imprisoned",
      })),
    }),
  );
  expect(screen.queryByRole("button", { name: "Claim back" })).toBeNull();
  expect(screen.getByText(/Burned in/)).toBeInTheDocument();
  expect(screen.getByText(/Dragged to/)).toBeInTheDocument();
});

it("keeps a claimed champion's title without a second claim", () => {
  const e = event({
    status: "finished",
    round: 3,
    roundWords: ["11", "22", "33"],
  });
  const id = liveBracket(e)?.champion?.tokenId;
  e.entrants = entrants.map((w) => ({
    ...w,
    owner: w.tokenId === id ? MINE.toLowerCase() : THEIRS,
    status: "returned",
  }));
  withActions(e);
  fireEvent.click(screen.getByText("Show results and claims"));
  expect(screen.getByText(/King of Muscle Mountain/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Claim back" })).toBeNull();
});

it("offers no entry or withdrawal before the scheduled start", () => {
  withActions({ ...signup, signupStart: 20, signupEnd: 0 });
  expect(screen.queryByText("Send a Warrior up")).toBeNull();
  expect(screen.queryByText("Withdraw")).toBeNull();
});

it("offers a single replay for two wallet mates, hides the outcome on a new device and keeps earlier claims available", () => {
  const first = event({
    round: 2,
    roundWords: ["11"],
    odds: { death: [0, 0, 0, 0, 0], prison: [0, 0, 0, 0, 0] },
  });
  const match = liveBracket(first)?.rounds[0].matches[0];
  if (match?.kind !== "fought") throw new Error("missing fight");
  first.entrants = entrants.map((w) => ({
    ...w,
    owner: [match.first.tokenId, match.second.tokenId].includes(w.tokenId)
      ? MINE.toLowerCase()
      : THEIRS,
    status: w.tokenId === match.loser.tokenId ? "freed" : w.status,
    roundOut: w.tokenId === match.loser.tokenId ? 1 : 0,
  }));
  withActions(first);
  expect(
    screen.getAllByRole("link", { name: /Watch Warrior .* vs Warrior/ }),
  ).toHaveLength(1);
  expect(screen.queryByText("Claim back")).toBeNull();
  fireEvent.click(screen.getByText("Show results and claims"));
  expect(screen.getByText("Jump to claims (1)")).toBeVisible();
  fireEvent.click(screen.getByText("Got it"));
  cleanup();
  withActions({ ...first, round: 3, roundWords: ["11", "22"] });
  expect(screen.getByText("Show results and claims")).toBeVisible();
  expect(screen.getByText("Claim back")).toBeVisible();
});

const stopped = (count: number) =>
  event({
    status: "aborted",
    entrants: Array.from({ length: count }, (_, index) => ({
      ...entrants[0],
      tokenId: String(index),
      name: `Warrior ${index}`,
    })),
  });

describe("claiming several at once", () => {
  it("keeps separate buttons when the wallet can't batch or has one claim", () => {
    withActions(stopped(3));
    expect(screen.queryByRole("button", { name: /Claim all/ })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Claim back" })).toHaveLength(
      3,
    );
    cleanup();
    withActions(
      event({
        status: "aborted",
        entrants: entrants.map((w) =>
          w.tokenId === "0" ? { ...w, status: "returned" } : w,
        ),
      }),
      { batch: "supported" },
    );
    expect(screen.queryByRole("button", { name: /Claim all/ })).toBeNull();
  });

  it("claims everyone together and stops offering them once they're home", () => {
    const run = withActions(stopped(3), { batch: "supported" });
    expect(screen.queryByText(/smart account/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Claim all 3" }));
    expect(run).toHaveBeenCalledWith(
      { kind: "claimAll", tokenIds: ["0", "1", "2"], seasonId: 1 },
      expect.any(Function),
    );
    act(() => run.mock.calls[0][1]());
    expect(screen.getByText(/3 Warriors are home/)).toBeVisible();
    expect(screen.queryByRole("button", { name: /Claim/ })).toBeNull();
  });

  it("splits a large wallet into batches of different Warriors", () => {
    const run = withActions(stopped(12), { batch: "supported" });
    fireEvent.click(screen.getByRole("button", { name: "Claim 10 of 12" }));
    act(() => run.mock.calls[0][1]());
    fireEvent.click(screen.getByRole("button", { name: "Claim all 2" }));
    const [first, second] = run.mock.calls.map(([action]) => action.tokenIds);
    expect(new Set([...first, ...second]).size).toBe(12);
  });

  it("warns before a wallet asks to become a smart account and shows a failure", () => {
    withActions(stopped(2), {
      batch: "ready",
      state: { kind: "failed", tokenId: "all", message: "Cancelled." },
    });
    expect(screen.getByText(/smart account/)).toBeVisible();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it("leaves out Warriors whose fights haven't been watched", () => {
    const e = event({ round: 2, roundWords: ["11"] });
    withActions(
      { ...e, entrants: e.entrants.map((w) => ({ ...w, status: "freed" })) },
      { batch: "supported" },
    );
    expect(screen.queryByRole("button", { name: /Claim/ })).toBeNull();
    fireEvent.click(screen.getByText("Show results and claims"));
    expect(screen.getByRole("button", { name: "Claim all 2" })).toBeVisible();
  });
});
