import {
  afterCheck,
  MAX_FAILED_CHECKS,
  MIN_SUBSCRIPTION_WEI,
  nextKeeperStep,
  oracleIsSlow,
  subscriptionProblem,
  type KeeperSeason,
} from "./keeper";

const season = (overrides: Partial<KeeperSeason>): KeeperSeason => ({
  status: "signup",
  signupEnd: 1000n,
  nextRoundAt: 0n,
  requestId: 0n,
  randomnessReady: false,
  requestedAt: 0n,
  ...overrides,
});

describe("nextKeeperStep", () => {
  it("waits for sign-up to end, then closes it", () => {
    expect(nextKeeperStep(season({}), 999n)).toEqual({
      kind: "wait",
      reason: "Sign-up is still open.",
      until: 1000n,
    });
    expect(nextKeeperStep(season({}), 1000n)).toEqual({ kind: "closeSignup" });
  });

  it("never closes a sign-up that hasn't reached the minimum", () => {
    expect(nextKeeperStep(season({ signupEnd: 0n }), 10n ** 12n)).toMatchObject(
      { kind: "wait", until: null },
    );
  });

  it("seeds the bracket only once the oracle has answered", () => {
    expect(
      nextKeeperStep(season({ status: "seeding", requestId: 5n }), 2000n).kind,
    ).toBe("wait");
    expect(
      nextKeeperStep(
        season({ status: "seeding", requestId: 5n, randomnessReady: true }),
        2000n,
      ),
    ).toEqual({ kind: "seedBracket" });
  });

  it("starts a round when it is due and nothing is pending", () => {
    const running = season({ status: "running", nextRoundAt: 5000n });
    expect(nextKeeperStep(running, 4999n)).toMatchObject({
      kind: "wait",
      until: 5000n,
    });
    expect(nextKeeperStep(running, 5000n)).toEqual({ kind: "startRound" });
  });

  it("uses the opening break deadline published by settlement", () => {
    const end = 4000n;
    const due = end + 900n;
    const next = season({ status: "running", nextRoundAt: due });

    expect(nextKeeperStep(next, end)).toMatchObject({
      kind: "wait",
      until: due,
    });
    expect(nextKeeperStep(next, due)).toEqual({ kind: "startRound" });
    expect(nextKeeperStep({ ...next, requestId: 7n }, due).kind).toBe("wait");
  });

  it("never asks the oracle twice for one round", () => {
    expect(
      nextKeeperStep(
        season({ status: "running", nextRoundAt: 0n, requestId: 9n }),
        5000n,
      ),
    ).toMatchObject({ kind: "wait", until: null });
  });

  it("settles fights once a round's coins are flipped", () => {
    expect(
      nextKeeperStep(
        season({ status: "running", requestId: 9n, randomnessReady: true }),
        5000n,
      ),
    ).toEqual({ kind: "resolveMatches" });
  });

  it.each(["finished", "aborted", "unscheduled"] as const)(
    "stops once the event is %s",
    (status) => {
      expect(nextKeeperStep(season({ status }), 5000n).kind).toBe("done");
    },
  );
});

describe("subscriptionProblem", () => {
  const mountain = "0x00000000000000000000000000000000000000F1";
  const consumers = [mountain.toLowerCase()];

  it("accepts a funded subscription that lists the tournament", () => {
    expect(
      subscriptionProblem(
        { nativeBalance: MIN_SUBSCRIPTION_WEI, consumers },
        mountain,
      ),
    ).toBeNull();
  });

  it("reports a balance too low for the oracle to answer", () => {
    expect(
      subscriptionProblem(
        { nativeBalance: MIN_SUBSCRIPTION_WEI - 1n, consumers },
        mountain,
      ),
    ).toMatch(/below 0.1 ETH/);
  });

  it("reports a tournament that was never added", () => {
    expect(
      subscriptionProblem(
        { nativeBalance: 10n ** 18n, consumers: [] },
        mountain,
      ),
    ).toMatch(/not a consumer/);
  });
});

describe("oracleIsSlow", () => {
  it("warns only about an unanswered request older than an hour", () => {
    const waiting = season({
      status: "running",
      requestId: 9n,
      requestedAt: 1000n,
    });
    expect(oracleIsSlow(waiting, 4599n)).toBe(false);
    expect(oracleIsSlow(waiting, 4600n)).toBe(true);
    expect(oracleIsSlow({ ...waiting, randomnessReady: true }, 9999n)).toBe(
      false,
    );
  });
});

describe("afterCheck", () => {
  const run = { endsAt: 1000, alarmed: false, failedChecks: 0 };

  it("keeps checking until the time is up", () => {
    expect(afterCheck(run, 999)).toBe("continue");
    expect(afterCheck(run, 1000)).toBe("finish");
  });

  it("fails at once when a person is needed", () => {
    expect(afterCheck({ ...run, alarmed: true }, 0)).toBe("fail");
    expect(afterCheck({ ...run, alarmed: true }, 1000)).toBe("fail");
  });

  it("rides out a short outage but reports a long one", () => {
    const failing = { ...run, failedChecks: MAX_FAILED_CHECKS };
    expect(
      afterCheck({ ...failing, failedChecks: MAX_FAILED_CHECKS - 1 }, 0),
    ).toBe("continue");
    expect(afterCheck(failing, 0)).toBe("fail");
  });

  it("never stops a run with no time limit", () => {
    expect(
      afterCheck({ endsAt: null, alarmed: true, failedChecks: 99 }, 1e15),
    ).toBe("continue");
  });
});
