# Battle of Muscle Mountain · implementation and handoff

Branch `feat/muscle-mountain` began this pass at `c8a1c32`. The owner asked for milestone commits and this living plan. Read the first unchecked item, inspect `git status -sb` and `git log --oneline -10`, and continue in order. Keep this file in each milestone commit with test results, decisions and any unfinished work. Do not stage unrelated files such as the pre-existing untracked `art/` directory.

## Event decisions

- The titan forgot his own name. He remembers every Warrior who climbed. Make a first-round exit worth remembering.
- Keep the one-time bracket, coin flips, uncapped entries, loser odds, actual Prison handoff and release on refusal. No new practice mode, additional mints, paid asset generation, custom videos, or dependency on the Book of Lore. The site's Lore endpoints returned errors on Dec 19, 2026. Use local metadata and existing art.
- Reuse the Next.js app, existing replay and wallet components. Prefer deterministic templates, browser rendering and local favorites. Predictions and watch parties can run in existing community channels. No external announcements or deployments are authorized.
- Read root AGENTS.md and the relevant local Next.js guides before coding. For Solidity follow contracts/muscle-mountain/AGENTS.md. Never broadcast, fund or deploy as part of these tasks.

## Milestones

- [x] **M1 · Trustworthy results and claims.** Pin reads to one block. Distinguish the original roll from a refused transfer. Honor final entrant state in the recap, bracket, memorial and actions. Keep burns and imprisonments after abort. Expose earlier season claims after rescheduling. Test refusal, abort, claimed champion and refunded entries.
- [x] **M2 · Gates and consent.** Share the clock and gate rules across the overview, live view and wallet. Handle a future start, the reset when the field falls below the minimum and a closed gate awaiting the draw. Enable public navigation with the feature flag. Show live rules, conditional and overall risk, recipient consequences, backpack link, ID lookup and confirmation before entry. Check Prison readiness before scheduling and monitor it during the climb.
- [x] **M3 · Live viewing and costs.** Fix the first Fight Night appearing after a poll, start the ledges on the active round, center a selection, identify a single play-in and rotate rival matchups. Reduce snapshot traffic, avoid overlapping requests, pause background tabs and keep claims fresh.
- [x] **M4 · Personal fights and spectators.** Use real traits in deterministic entrances and moves. Preload portraits, add shareable spoiler-free replays including the final, preserve quick results and claims. Add local favorites and a way to follow an opponent.
- [x] **M5 · Chronicle.** Give every entrant a public record with history, replay links, a tribute for the fallen, eventual champion distinction, Prison history and a reusable browser-rendered downloadable poster. Crown the champion, list all entrants and provide a static results and portrait archive path for the finished event.
- [x] **M6 · Rehearsal and handoff.** Verify the feature on mobile and desktop with simulated snapshots. Cover scheduling, the 31 → 32 → 31 → 32 sequence, opening results without refresh, a 33-entrant play-in, a large field, final replay and poster export. Document release and post-event tasks.

## Where to work

- `src/app/magic/muscle-mountain/` contains overview, lore and bracket. The `live/` subdirectory contains wallet, replay, memorial and spectator UI.
- `src/lib/muscle-mountain/` contains bracket math, snapshot reads, standing, wallet and keeper logic. The API is under `src/app/api/muscle-mountain/`.
- `contracts/muscle-mountain/` contains the tournament, scripts and tests. The Prison's receiving rules are in `contracts/forgotten-prison/src/ForgottenPrison.sol`. The deployment script checks the collection. The Prison was open in a read-only check at mainnet block 26,665,484. Recheck at launch.

## Verification

Use Node 26 and pnpm. On this workstation the binaries live in `~/.local/share/fnm/node-versions/v26.15.0/installation/bin` and `~/.foundry/bin`. Run `pnpm type-check`, `pnpm test --runInBand muscle-mountain`, scoped ESLint and `git diff --check`. For Solidity run `make check` inside the contract directory and `forge test --match-path test/fork/MainnetLaunch.t.sol` with archive RPC when available. The baseline had 67 app tests, 55 local Forge tests and two launch fork tests passing. Use local fixtures for browser checks, never an actual wallet. Keep credentials in ignored local configuration.

## Progress log

- [x] Completed the [community experience review](muscle-mountain-community-review.md) against `4df9c78`. Rehearsed a first-fight burn, an eight-Warrior wallet and disconnected spectators in local Chrome. Checked the commentary and tributes across all 16,000 records. The review contains proposed improvements and reproduction steps. No product changes or launch actions in this pass.

- [x] Replaced the turnout slider with ten selectable Warrior counts and a tournament preview. The opening draw follows the projected fates. Checked the 33-Warrior play-in at 320, 390 and 1280 px. Averages now display up to two decimals.

- [x] Redesigned Higher is deadlier with equal-width segmented bars, labeled outcomes, a dynamic burn comparison and field averages to one decimal. Prison rolls count attempted transfers. Verified Chrome at 320, 390 and 1280 px, type-check, scoped lint and all 93 Muscle Mountain tests.

- Planning `1a818f3` · Review incorporated above. No application changes yet. Begin M1.
- M1 `5f03358` · Claims follow custody, abort preserves completed fights, and ?season= links reach earlier claims. TypeScript, scoped ESLint and 71 tests passed. Next M2.
- M2 `e8ae64b` · Live gates, navigation, entry review, ID lookup, scheduling guard and keeper warnings complete. 73 app tests, type-check, scoped ESLint, 55 local Forge tests and both pinned launch tests passed. Next M3.
- M3 `aff3893` · Shared cached snapshots, smaller conditional updates, adaptive polling and the live spectator fixes complete. 77 tests, type-check, scoped ESLint and diff checks passed. Next M4.
- M4 `6ebf63c` · Local trait walkouts, bounded portrait preload, spoiler-free fight and record links, final invitation, hidden fresh wallet outcomes and favorites complete. TypeScript, scoped ESLint and 80 tests passed. Next M5.
- Draw clarification `25e4831` · The contract fills the next power of two and draws all byes at once. The story, field slider, closed gate and holder panel explain why 33 means one play-in, 31 byes and 16 fights in round two. No bracket changes. 81 tests, type-check and scoped ESLint passed.
- M5 `92ea522` · Hall of Champions, public records, walkout choices, downloadable posters, tributes and a read-only static archive path complete. 85 focused tests, type-check and scoped ESLint passed. Exporter rejected missing arguments as expected. No production export until the real draw. Next M6.
- M6 · Type-check, scoped ESLint, 394 Jest tests (including 87 focused tests) and 8 Chrome tests passed. The tests cover navigation, the mobile entry link, the gate reset, a 33-Warrior play-in, a 1,024-Warrior bracket, local follows, the shared final and a 1080 × 1350 poster on desktop and mobile. The archived replay made zero live event requests. An offline exporter rehearsal produced results and two fixture PNGs from mocked reads pinned to one finalized block. No production launch, wallet signatures or public export performed.

Check the Opening Bloodbath follow-up below before resuming the operator checklist when release work is authorized. Check the commit history for the latest rehearsal results.

## Repeat the browser rehearsal

Use two terminals at the repo root. The feature is enabled by default in development. Allow the initial webpack compilation to finish before starting Playwright. If a different browser is installed, point CHROME_PATH to it or omit that variable to use Playwright’s bundled Chromium.

```sh
pnpm exec next dev --webpack --hostname 127.0.0.1 --port 3100
```

```sh
MUSCLE_MOUNTAIN_E2E=1 CHROME_PATH=/opt/google/chrome/chrome pnpm exec playwright test tests/e2e/muscle-mountain.spec.ts --workers=1 --reporter=list
```

The opt-in suite uses simulated seasons, local portrait stand-ins and disconnected wallet state. It checks the PNG dimensions and writes sample output under the ignored `test-results/` directory. The Playwright web server check may log an unrelated homepage Supabase error on an unconfigured workstation. Use the event URL for manual inspection.

## Operator checklist for a future launch

These tasks require a real event or release approval. A completed engineering milestone does not authorize publishing the site or sending a transaction.

- [ ] **Before release** — Confirm the intended network, tournament address, Prison address, keeper, oracle, schedule and posted odds with the operator. The review found no configured `PRISON_AUCTION` in the contract deployment environment. Compare against `contracts/muscle-mountain/.env.example`. The tested mainnet Prison was `0x7a258A7ed776d88Ec7E19a03019a632c4F097EF8`. Recheck its collection and open state immediately before scheduling. A shutdown later still requires the refusal fallback.
- [ ] **Stage the site** — Set the verified tournament address in `MUSCLE_MOUNTAIN_ADDRESS` and configure `NEXT_PUBLIC_RPC_URL` for chain reads. Leave `MUSCLE_MOUNTAIN_ARCHIVE_SEASON` unset during the event. Check the production build and mobile wallet flows against a safe test deployment, including an empty wallet, several Warriors, ID lookup, withdrawals, actual receipt refresh and an earlier season claim. Check real portrait CORS from the intended site origin. The automated browser rehearsal never signs. Enable the production event with `MUSCLE_MOUNTAIN_ENABLED=1` only on release.
- [ ] **Plan the viewing times** — At 33 entrants, the shuffled first round consists of 31 byes and one fight. Its winner joins 31 Warriors for 16 fights in the next round. The first full round becomes eligible 15 minutes after the last play-in settles. Plan one opening-night viewing and allow for transaction and oracle delays. Confirm the configured interval for subsequent rounds before announcing a time. For the live opener, use one continuous `pnpm mountain:keeper` process to follow the deadline. Coordinate with the scheduled keeper so only one instance submits transactions. The ten-minute GitHub schedule can add a wait after the round becomes eligible.
- [ ] **Preserve portraits early** — From the repo root, with the real mainnet address and RPC in ignored `.env.local`, run `pnpm mountain:archive 1 --portraits-only` during sign-up and repeat once sign-up close has finalized. Replace 1 with the actual season throughout. The exporter reads finalized state, reuses saved PNGs and fetches at most three at once. Keep this directory for the final export. If the keeper moves immediately, the first burn may precede finality. Keep any early backups of withdrawn entrants out of the public archive.
- [ ] **During the climb** — Watch the keeper logs, oracle and Prison warnings. Test that the wallet recap and replay reflect any refusal. Public URLs use `/magic/muscle-mountain/live?season=1&warrior=10` and `?season=1&fight=1-31` for the play-in in a 33-Warrior draw. Rounds are one-based and match indices are zero-based. A reschedule leaves earlier claims at `?season=1&results=1`.
- [ ] **After finality** — Run `pnpm mountain:archive 1` using the same workspace. Inspect the results, champion, totals and portrait count under `public/muscle-mountain/season-1/`. The script checks the settled bracket and never writes partial results. Review hosting size before publishing. After publishing those files, verify `?season=1&archive=1&results=1` without RPC and the live claims link with RPC. Set `MUSCLE_MOUNTAIN_ARCHIVE_SEASON=1` to default spectators to the static data. Keep the event flag and live contract configuration for claims. An abort remains on the live path.
- [ ] **Community close** — Consider a shared viewing of the final and a reading of the fallen. No extra mint, new collectible, per-person rendering service or Lore endpoint is required. Keep Lore links out until the individual story pages and JSON endpoints both recover.

## Opening Bloodbath follow-up

Opening night includes every play-in and the first full round. The fixed 15-minute break starts when the final play-in batch settles. The first full round can request randomness when that break ends. Use the updated contract bytecode for launch.

- [x] **B1** (`10d3a9b`) — Set the on-chain deadline from the final play-in batch. Verified 32, 33 and 48 entrants and later rounds. All 58 local contract tests and both launch fork tests passed.
- [x] **B2** — Updated the entry review, story, odds slider and live countdown. Verified that the keeper uses the deadline published by settlement. Type-check, scoped ESLint, 92 focused tests and all 8 desktop and mobile browser checks passed. Release work resumes at the operator checklist.

## Opening-night rehearsal on Anvil

- [x] Rehearsed a 33-Warrior field with the real tournament contract, mock Warriors, a mock Prison and a mock oracle. Mobile Chrome connected through an injected test provider that forwarded approvals to unlocked Anvil accounts. Next read event and wallet state from Anvil.
- [x] Checked the empty wallet, two eligible Warriors, risk acknowledgement before sending, ID lookup and the `31 → 32 → 31 → 32 → 33` sign-up sequence. Checked receipts and NFT ownership on entry and withdrawal. The live roster can lag briefly after a receipt because of the shared snapshot cache. One five-second browser assertion expired, and the roster updated on the follow-up fetch without a reload.
- [x] Ran the existing local keeper for each move. It closed sign-up, accepted the mock draw and settled the play-in in four batches of eight bracket slots. The mobile page showed the replay and the 15-minute countdown. Anvil time was advanced for the timing checks. One second before eligibility the keeper waited. At eligibility it requested the first full round.
- [x] Settled all 16 first-full-round fights in two batches. Verified the two-day interval returned for round three. Claimed fixture Warrior #100 through the mobile wallet and verified the receipt, returned ownership and disappearance of the claim action. Checked the direct play-in link on desktop with the real local API.
- [ ] Repeat with an actual wallet extension on the intended release setup. The local rehearsal used a simulated wallet provider and mock oracle responses, so it did not measure live confirmation latency or check production wallet behavior.

## Community implementation

The owner approved all [review recommendations](muscle-mountain-community-review.md). Keep the existing game rules and use local data and browser rendering.

- [x] C1 · Farewells and coronation. A burn holds the embedded replay for the tribute and the next fight control. Both record links, follow and on-demand memorial art are available after the roll. The final names the champion, counts actual wins and lists opponents. 95 focused tests passed.
- [x] C2 · Pre-draw records, grouped claims, same-wallet replay deduplication, spoiler-safe closing and a personal catch-up route. Completion is stored locally per season, contract and wallet when a personal replay lands. 98 focused tests passed.
- [x] C3 · Watch and search shortcuts, consistent play-in labels and viewport-aware stage. Confirmed in mobile Chrome that the play-in waited offscreen for 19.5 seconds and started on scroll. Type-check, lint and 98 tests passed.
- [x] C4 · Rotating equipment, proper titles, previous victories and same-wallet rivalries. All 16,000 catalog inscriptions differ including names. First entrances used 4,696 strikes, 4,839 flexes and 6,465 guards. Type-check, lint and 100 focused tests passed.
- [x] C5 · Ran all three community walkthroughs with simulated snapshots. The first-loss holder downloaded a memorial, followed the opponent and returned to a watched fight. A clean browser kept the result hidden. The eight-Warrior wallet retained all six previous claims through a quarterfinal and had one watch link for each shared fight. Following #10 and refreshing preserved the final invitation on both desktop and mobile. The coronation poster downloaded at both widths.
- [x] Tightened the live header and wallet recap, kept token IDs readable, clipped sideways exit motion and brought the roll into view on small screens. Rechecked the seeded local season with real portrait files at 390 px. Use `/magic/muscle-mountain/live?season=1&fight=2-15` for the farewell and `?season=1&fight=6-0` for the coronation while this local fixture is running.
- [x] Final checks passed with type-check, scoped ESLint, 100 focused Jest tests and 10 desktop/mobile Playwright checks. The rehearsal used the walkthrough server on port 3123 with a temporary Playwright configuration. The commands above still target 3100 by default.

Implementation commits were `76e12e7`, `238a0a7`, `9018ba6` and `aded2be` followed by the C5 layout and regression checks. The event remains local. Resume with the real wallet extension rehearsal on an approved test deployment and the operator checklist. No contract settings changed.

- [x] Fight readability follow-up · Time each line by rendered word and character count, with minimums of 3 seconds for exchanges and 3.4 for finishers at 1×. Added 0.75× and aligned shared replays on short screens. The clock waits for the commentary to be visible. On mobile Chrome at 390 × 844 the three exchanges in the local 2-15 replay lasted 5.1, 6.3 and 6.1 seconds. Type-check, scoped ESLint and all 102 focused tests passed.
