import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { bracketShape } from "../../src/lib/muscle-mountain/bracket";
import { event } from "../../src/lib/muscle-mountain/test-event";
import { liveBracket } from "../../src/lib/muscle-mountain/live-bracket";
import { warriorsWithTraitsMap } from "../../src/data/warriorsWithTraitsMap";
import { signatureFor } from "../../src/lib/muscle-mountain/signatures";
import type {
  LiveEvent,
  LiveEntrant,
} from "../../src/lib/muscle-mountain/live-types";

// Rehearse against an enabled local server. Ordinary CI builds hide the event.
test.skip(
  process.env.MUSCLE_MOUNTAIN_E2E !== "1",
  "Run the opt-in Muscle Mountain rehearsal",
);
test.setTimeout(120000);
const live = "/magic/muscle-mountain/live";
const now = Math.floor(Date.now() / 1000);
const roster = (size: number): LiveEntrant[] =>
  Array.from({ length: size }, (_, index) => {
    const tokenId = String(index);
    return {
      tokenId,
      name: warriorsWithTraitsMap[tokenId].name,
      signature: signatureFor(tokenId),
      imageUrl: "/img/forgotten-prison/game/visitor.png",
      status: "entered",
      roundOut: 0,
      owner: "0x" + String(index + 1).padStart(40, "0"),
    };
  });

const draw = (size: number, done = 0, firstWord = 23) => {
  const { size: bracketSize, byes, rounds } = bracketShape(size);
  const finished = done === rounds;
  const draw = event({
    source: "mainnet",
    chainTime: now,
    signupStart: now - 90000,
    signupEnd: now - 10,
    nextRoundAt: now + 120,
    minEntrants: 32,
    entrants: roster(size),
    bracketSize,
    byes,
    totalRounds: rounds,
    round: Math.min(done + 1, rounds),
    roundWords: Array.from({ length: done }, (_, i) =>
      String(firstWord + i * 17),
    ),
    status: finished ? "finished" : "running",
  });
  draw.contract.chainId = 1;
  const bracket = liveBracket(draw);
  if (!bracket) throw new Error("No draw");
  for (const round of bracket.rounds)
    for (const match of round.matches) {
      if (match.kind !== "fought") continue;
      const loser = draw.entrants[Number(match.loser.tokenId)];
      loser.status = match.fate === "fell" ? "fallen" : match.fate;
      loser.roundOut = round.round;
    }
  if (bracket.champion)
    draw.entrants[Number(bracket.champion.tokenId)].status = "champion";
  draw.fallen = bracket.fallen.length;
  draw.imprisoned = bracket.imprisoned.length;
  return draw;
};

const simulate = async (page: Page, initial: LiveEvent) => {
  let snapshot = initial;
  let polls = 0;
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({ json: {} }),
  );
  await page.route("**/api/lore", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/muscle-mountain/live**", (route) => {
    polls++;
    return route.fulfill({
      json: route.request().url().includes("summary")
        ? { ...snapshot, count: snapshot.entrants.length }
        : snapshot,
    });
  });
  await page.route("**/muscle-mountain/season-1/results.json", (route) =>
    route.fulfill({ json: snapshot }),
  );
  await page.route("**/api/warriors/img/*.png", (route) =>
    route.fulfill({ path: "public/img/forgotten-prison/game/visitor.png" }),
  );
  return {
    errors,
    polls: () => polls,
    update: async (next: LiveEvent) => {
      snapshot = next;
      // Wake the same polling hook a spectator triggers on returning to the tab.
      await page.evaluate(() =>
        document.dispatchEvent(new Event("visibilitychange")),
      );
    },
  };
};

const fits = async (page: Page) => {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(1);
};

const expectEventPreview = async (page: Page, title: string) => {
  await expect(page).toHaveTitle(title);
  const description = await page
    .locator('meta[name="description"]')
    .getAttribute("content");
  expect(description).toBeTruthy();
  expect(description).not.toMatch(/House of Wizards|\bDAO\b/i);
  for (const [key, prefix] of [
    ["property", "og"],
    ["name", "twitter"],
  ]) {
    await expect(
      page.locator(`meta[${key}="${prefix}:title"]`),
    ).toHaveAttribute("content", title);
    await expect(
      page.locator(`meta[${key}="${prefix}:description"]`),
    ).toHaveAttribute("content", description ?? "");
  }
};

test("only a confirmed Warrior can share an entry poster and public record", async ({
  page,
}, info) => {
  const entrant = roster(11)[10];
  const signup = event({
    source: "mainnet",
    status: "signup",
    chainTime: now,
    signupStart: now - 30,
    seedWord: null,
    round: 0,
    entrants: [],
  });
  signup.contract.chainId = 1;
  const control = await simulate(page, signup);
  await page.route("**/api/muscle-mountain/wallet**", (route) =>
    route.fulfill({ json: { warriors: [entrant] } }),
  );
  // A read-only provider. No real wallet, social network or share sheet.
  await page.addInitScript((owner) => {
    localStorage.setItem(
      "wagmi.store",
      JSON.stringify({
        state: { current: "test.mountain.wallet", chainId: 1 },
      }),
    );
    localStorage.setItem(
      "wagmi.recentConnectorId",
      JSON.stringify("test.mountain.wallet"),
    );
    const provider = {
      on: () => {},
      removeListener: () => {},
      request: async ({ method }: { method: string }) => {
        if (method === "eth_chainId") return "0x1";
        if (method === "eth_accounts") return [owner];
        if (method === "wallet_getCapabilities") return {};
        throw new Error(`Unsupported wallet request ${method}`);
      },
    };
    window.addEventListener("eip6963:requestProvider", () =>
      window.dispatchEvent(
        new CustomEvent("eip6963:announceProvider", {
          detail: {
            provider,
            info: {
              uuid: "ff6b4100-b1f7-4ef6-9f8b-fb9dbdd01864",
              name: "Mountain test wallet",
              icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>",
              rdns: "test.mountain.wallet",
            },
          },
        }),
      ),
    );
    Object.defineProperties(navigator, {
      canShare: {
        value: (data: ShareData) => data.files?.[0]?.type === "image/png",
      },
      share: {
        value: async (data: ShareData) => {
          sessionStorage.setItem(
            "shared",
            data.files?.[0]?.name + " " + data.url,
          );
        },
      },
      clipboard: {
        value: {
          writeText: async (value: string) =>
            sessionStorage.setItem("copied", value),
        },
      },
    });
  }, entrant.owner);
  await page.goto(live + "?mine=1", { waitUntil: "domcontentloaded" });
  await expectEventPreview(page, "Live: Muscle Mountain Mayhem");
  const mine = page.getByRole("region", { name: "My Warriors" });
  await expect(
    mine.getByRole("button", { name: "Enter", exact: true }),
  ).toBeVisible();
  const share = mine.getByRole("button", { name: "Share entry" });
  await expect(share).toHaveCount(0);
  const entered = { ...signup, entrants: [entrant] };
  await control.update(entered);
  await share.click();
  const dialog = page.getByRole("dialog", {
    name: /Share entry for Bellicina/,
  });
  await expect(
    dialog.getByRole("img", {
      name: `${entrant.name} #10 officially entered in Muscle Mountain Mayhem`,
      exact: true,
    }),
  ).toBeVisible();
  const url = new URL(live + "?warrior=10", page.url()).href;
  const intent = new URL(
    await dialog
      .getByRole("link", { name: "Share on X" })
      .evaluate((link: HTMLAnchorElement) => link.href),
  );
  expect(intent.origin).toBe("https://x.com");
  expect(intent.searchParams.get("url")).toBe(url);
  expect(intent.searchParams.get("text")).toContain(
    entrant.name + " #10 into MUSCLE MOUNTAIN MAYHEM",
  );
  await dialog.getByText("Copy link").click();
  expect(await page.evaluate(() => sessionStorage.getItem("copied"))).toBe(url);
  const download = page.waitForEvent("download");
  await dialog.getByText("Download poster").click();
  const poster = await download;
  expect(poster.suggestedFilename()).toBe(
    "muscle-mountain-mayhem-warrior-10-entry.png",
  );
  const path = info.outputPath("entry.png");
  await poster.saveAs(path);
  const png = await readFile(path);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1350]);
  await fits(page);
  expect(
    await page.evaluate(() => sessionStorage.getItem("shared")),
  ).toBeNull();
  await dialog.getByText("Share poster").click();
  expect(await page.evaluate(() => sessionStorage.getItem("shared"))).toBe(
    poster.suggestedFilename() + " " + url,
  );
  await control.update(signup);
  await expect(dialog).toHaveCount(0);
  await expect(share).toHaveCount(0);
  expect(control.errors).toEqual([]);
});

test("signup reset, the Opening Bloodbath and regular rounds without reloading", async ({
  page,
}) => {
  const signup = (count: number, end = 0, start = now - 30) =>
    event({
      status: "signup",
      minEntrants: 32,
      chainTime: now,
      signupStart: start,
      signupEnd: end,
      entrants: roster(count),
      seedWord: null,
      round: 0,
      totalRounds: 0,
    });
  const control = await simulate(page, signup(0, 0, now + 3600));
  await page.goto(live, { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Sign-ups open soon")).toBeVisible();
  for (const [count, end] of [
    [31, 0],
    [32, now + 86330],
    [31, 0],
    [32, now + 86400],
  ]) {
    await control.update(signup(count, end));
    await expect(
      page.getByText(end ? "Last call" : "Sign-ups are open"),
    ).toBeVisible();
  }
  await control.update(signup(33, now - 1));
  await expect(
    page.getByText(/Two Warriors face off in a play-in\. 31 Warriors get byes/),
  ).toBeVisible();
  await control.update(draw(33));
  await expect(
    page.getByRole("heading", { name: "Opening play-in", exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByText(/All 32 survivors.*15 minutes/)).toBeVisible();
  await expect(page.locator("[data-warrior]").first()).toBeVisible();
  await expect(page.locator("#fight-night")).toHaveCount(0);
  await fits(page);
  await control.update({ ...draw(33, 1), nextRoundAt: now + 15 * 60 });
  await expect(
    page.getByText(/Round 2 of 6 starts in 00:1[45]:/),
  ).toBeVisible();
  await expect(page.locator("#fight-night")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Watch the play-in" }),
  ).toHaveAttribute("href", "?season=1&fight=1-31");
  await expect(page.getByLabel("Warrior name or number")).toBeInViewport();
  await expect(page.getByText("Fight 1 of 1", { exact: true })).toBeVisible();
  await expect(page.locator("#up-next")).toContainText("32");
  await control.update({ ...draw(33, 2), nextRoundAt: now + 2 * 86400 });
  await expect(page.getByText(/Round 3 of 6 starts in [12]d/)).toBeVisible();
  await expect(
    page.getByRole("tab", { name: "Round of 32" }).first(),
  ).toBeVisible();
  await expect(
    page.getByText("Opening Bloodbath", { exact: true }),
  ).toHaveCount(0);
  await fits(page);
  expect(control.errors).toEqual([]);
});

test("large bracket opens on active ledges and a followed Warrior persists", async ({
  page,
}) => {
  const control = await simulate(page, draw(1024));
  await page.goto(live, { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-warrior]")).toHaveCount(8);
  await page.getByLabel("Warrior name or number").fill("#10");
  await page.getByRole("button", { name: /Bellicina.*#10/ }).click();
  const card = page.getByRole("complementary", { name: /Bellicina/ });
  await card.getByRole("button", { name: "Follow Warrior" }).click();
  await expect(page.locator('[data-warrior="10"]')).toHaveCount(1);
  await card.getByRole("button", { name: "Close", exact: true }).click();
  expect(new URL(page.url()).searchParams.has("results")).toBe(false);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("region", { name: "Following" })).toContainText(
    "Bellicina",
  );
  await fits(page);
  expect(control.errors).toEqual([]);
});

test("archived final, public record and PNG work with no live calls", async ({
  page,
}, info) => {
  const snapshot = draw(32, 5);
  const control = await simulate(page, snapshot);
  await page.goto(live + "?season=1&archive=1", {
    waitUntil: "domcontentloaded",
  });
  await expect(
    page.getByRole("heading", { name: "Hall of Champions" }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Watch the final" }).click();
  await expect(page.locator("#fight-night")).toHaveText("Fight Night: Final");
  await expect(page.getByText(/King of Muscle Mountain/i)).toHaveCount(0);
  await expect(page.getByText(/ versus .*!/).first()).toBeVisible();
  await fits(page);
  await page.getByRole("button", { name: "Skip to end" }).click();
  await expect(page.getByRole("button", { name: "Watch again" })).toBeVisible();
  const ceremony = page.getByRole("region", { name: "Coronation" });
  await expect(ceremony.getByText("Download champion poster")).toBeVisible();
  await expect(ceremony.getByRole("listitem")).toHaveCount(5);
  // A freed fighter exits sideways. The animation must not widen the viewport.
  await page.locator("#fight-night").evaluate((heading) =>
    Promise.all(
      heading
        .closest("section")
        ?.getAnimations({ subtree: true })
        .filter((animation) => animation.effect?.getTiming().iterations === 1)
        .map((animation) => animation.finished.catch(() => undefined)) ?? [],
    ),
  );
  expect(await page.evaluate(() => window.innerWidth)).toBeLessThanOrEqual(
    (page.viewportSize()?.width ?? 0) + 1,
  );
  await fits(page);
  await page.getByRole("link", { name: "Show the Chronicle" }).click();
  await expect(
    page.getByRole("heading", { name: "Hall of Champions" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "See the winning run" }).click();
  const card = page.getByRole("complementary", { name: /climb/ });
  await expect(card.getByRole("link", { name: "Watch fight" })).toHaveCount(5);
  await fits(page);
  const download = page.waitForEvent("download");
  await card.getByRole("button", { name: "Download poster" }).click();
  const poster = await download;
  expect(poster.suggestedFilename()).toMatch(
    /^muscle-mountain-mayhem-warrior-\d+\.png$/,
  );
  const path = info.outputPath("poster.png");
  await poster.saveAs(path);
  const png = await readFile(path);
  expect([png.readUint32BE(16), png.readUint32BE(20)]).toEqual([1080, 1350]);
  expect(control.polls()).toBe(0);
  expect(control.errors).toEqual([]);
});

test("the Magic menu and signup link lead to the live event", async ({
  page,
  isMobile,
}) => {
  const control = await simulate(
    page,
    event({
      status: "signup",
      seedWord: null,
      entrants: roster(31),
      minEntrants: 32,
      chainTime: now,
    }),
  );
  await page.goto("/magic/muscle-mountain", { waitUntil: "domcontentloaded" });
  await expectEventPreview(page, "Muscle Mountain Mayhem");
  const enter = page.getByRole("link", { name: "Enter a Warrior" });
  await expect(
    page.getByRole("heading", { name: "Muscle Mountain Mayhem", level: 1 }),
  ).toBeVisible();
  await expect(enter).toHaveAttribute("href", live);
  if (isMobile) {
    await expect(enter).toBeInViewport();
    await page.getByRole("button", { name: "Open menu", exact: true }).click();
    await page.getByRole("button", { name: "MAGIC", exact: true }).click();
  } else await page.getByRole("button", { name: "MAGIC", exact: true }).hover();
  await expect(
    page.getByRole("link", { name: "Muscle Mountain Mayhem", exact: true }),
  ).toHaveAttribute("href", "/magic/muscle-mountain");
  await fits(page);
  expect(control.errors).toEqual([]);
});

test("first-fight burn leads directly to a memorial poster and a follow", async ({
  page,
}) => {
  const snapshot = draw(32, 1, 26);
  const first = liveBracket(snapshot)?.rounds[0];
  const match = first?.matches.find(
    (m) => m.kind === "fought" && m.loser.tokenId === "1",
  );
  if (match?.kind !== "fought" || match.fate !== "fell")
    throw new Error("Missing opening burn");
  const control = await simulate(page, snapshot);
  await page.goto(live + "?season=1&fight=1-" + match.index, {
    waitUntil: "domcontentloaded",
  });
  await expect(page.getByText("View tribute")).toHaveCount(0);
  await page.getByRole("button", { name: "Skip to end" }).click();
  await expect(page.getByText(/Season \d+/i)).toHaveCount(0);
  const tribute = page.getByRole("region", { name: "The titan remembers" });
  await expect(tribute).toContainText("Sword of Babylon");
  const download = page.waitForEvent("download");
  await tribute.getByText("Download memorial poster").click();
  expect((await download).suggestedFilename()).toBe(
    "muscle-mountain-mayhem-warrior-1.png",
  );
  await page
    .getByRole("button", { name: "Follow " + match.winner.name, exact: true })
    .click();
  await fits(page);
  await page.getByText("View tribute").click();
  const card = page.getByRole("complementary", { name: /Gligamesh/ });
  await expect(card).toContainText("Sword of Babylon");
  await expect(card.getByText("Unfollow opponent")).toBeVisible();
  expect(control.errors).toEqual([]);
});

test("the preview follows a custom Warrior, centers the action and crowns the winner", async ({
  page,
}) => {
  const control = await simulate(page, event({ status: "signup" }));
  await page.goto("/magic/muscle-mountain#preview-climb", {
    waitUntil: "domcontentloaded",
  });
  const preview = page.getByRole("region", { name: "Preview the Climb" });
  const badge = preview.getByText("Simulation", { exact: true });
  await expect(preview).toContainText(
    "No real Warriors will be burned or imprisoned.",
  );
  const press = (name: string) =>
    preview.getByRole("button", { name, exact: true }).click();
  await preview.getByLabel("Warrior ID").fill("10");
  await press("Preview my Warrior");
  const pick = preview.getByRole("button", {
    name: /Root for Bellicina .* #10/,
    pressed: true,
  });
  // The first lookup compiles the local catalog route on the dev server.
  await expect(pick).toBeInViewport({ timeout: 45000 });
  await expect(preview.locator("[data-warrior]")).toHaveCount(16);
  await press("Auto-play");
  await expect(preview.getByRole("status")).toContainText("Fight 4 of 8", {
    timeout: 30000,
  });
  await press("Pause");
  await expect(badge).toBeInViewport({ ratio: 1 });
  const active = preview.locator("[data-active]");
  await expect(active).toBeInViewport({ ratio: 0.95 });
  await expect(preview.getByRole("status")).toContainText("Fight 4 of 8");
  await press("Skip round");
  for (const name of [
    "Onward to the Quarterfinals",
    "Into the Semifinals",
    "Crown the King",
  ]) {
    await press(name);
    await press("Skip round");
  }
  const champion = preview.getByRole("button", { name: /, champion$/ });
  await expect(champion).toBeInViewport({ ratio: 0.95 });
  await expect(badge).toBeInViewport({ ratio: 1 });
  const box = await champion.boundingBox();
  if (!box) throw new Error("No champion at the summit");
  expect(
    Math.abs(
      box.x +
        box.width / 2 -
        (await page.evaluate(() => document.documentElement.clientWidth / 2)),
    ),
  ).toBeLessThan(4);
  await fits(page);
  await press("Summon New Challengers");
  await expect(
    preview.getByRole("button", { name: "Let Them Fight!" }),
  ).toBeEnabled();
  await expect(preview.locator("[data-warrior]")).toHaveCount(16);
  await expect(champion).toHaveCount(0);
  expect(control.errors).toEqual([]);
});
