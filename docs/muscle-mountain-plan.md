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
- [ ] **M6 · Rehearsal and handoff.** Verify the feature on mobile and desktop with simulated snapshots. Cover scheduling, the 31 → 32 → 31 → 32 sequence, opening results without refresh, a 33-entrant play-in, a large field, final replay and poster export. Document release and post-event tasks.

## Where to work

- `src/app/magic/muscle-mountain/` contains overview, lore and bracket. The `live/` subdirectory contains wallet, replay, memorial and spectator UI.
- `src/lib/muscle-mountain/` contains bracket math, snapshot reads, standing, wallet and keeper logic. The API is under `src/app/api/muscle-mountain/`.
- `contracts/muscle-mountain/` contains the tournament, scripts and tests. The Prison's receiving rules are in `contracts/forgotten-prison/src/ForgottenPrison.sol`. The deployment script checks the collection. The Prison was open in a read-only check at mainnet block 26,665,484. Recheck at launch.

## Verification

Use Node 26 and pnpm. On this workstation the binaries live in `~/.local/share/fnm/node-versions/v26.15.0/installation/bin` and `~/.foundry/bin`. Run `pnpm type-check`, `pnpm test --runInBand muscle-mountain`, scoped ESLint and `git diff --check`. For Solidity run `make check` inside the contract directory and `forge test --match-path test/fork/MainnetLaunch.t.sol` with archive RPC when available. The baseline had 67 app tests, 55 local Forge tests and two launch fork tests passing. Use local fixtures for browser checks, never an actual wallet. Keep credentials in ignored local configuration.

## Progress log

- Planning · Review incorporated above. No application changes yet. Begin M1.
- M1 · Claims follow custody, abort preserves completed fights, and ?season= links reach earlier claims. TypeScript, scoped ESLint and 71 tests passed. Next M2.
- M2 · Live gates, navigation, entry review, ID lookup, scheduling guard and keeper warnings complete. 73 app tests, type-check, scoped ESLint, 55 local Forge tests and both pinned launch tests passed. Next M3.
- M3 · Shared cached snapshots, smaller conditional updates, adaptive polling and the live spectator fixes complete. 77 tests, type-check, scoped ESLint and diff checks passed. Next M4.
- M4 · Local trait walkouts, bounded portrait preload, spoiler-free fight and record links, final invitation, hidden fresh wallet outcomes and favorites complete. TypeScript, scoped ESLint and 80 tests passed. Next M5.
- Draw clarification · The contract fills the next power of two and draws all byes at once. The story, field slider, closed gate and holder panel explain why 33 means one play-in, 31 byes and 16 fights in round two. No bracket changes. 81 tests, type-check and scoped ESLint passed.
- M5 · Hall of Champions, public records, walkout choices, downloadable posters, tributes and a read-only static archive path complete. 85 focused tests, type-check and scoped ESLint passed. Exporter rejected missing arguments as expected. No production export until the real draw. Next M6.
