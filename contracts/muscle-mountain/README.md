# King of the Mountain

Standalone Forge project for King of the Mountain, the Muscle Mountain event: a one-time, idle,
single-elimination tournament for Forgotten Runes Warriors. No frontend
integration or onchain deployment is included yet.

Read [ethskills](https://ethskills.com/SKILL.md) before changing Solidity or deploying.

## How the tournament works

The tournament is held once. Internally it is a "season": if a season is cancelled
for too few entrants or aborted, the owner may schedule it again, but once a season
finishes with a champion `createSeason` reverts with `EventHeld` forever.

1. The owner schedules the season with fixed rules: sign-up window, round spacing,
   minimum entrants, and death and prison chances by round. There is no cap on entrants.
2. Holders enter by safe-transferring Warriors to the contract during sign-up, as
   many as they like, and may withdraw any of them until sign-up ends.
3. The keeper or owner calls `closeSignup` once due. The bracket is sized to the next power of two
   (the gap filled with first-round byes) and a Chainlink VRF seed is requested.
4. The keeper or owner calls `seedBracket` in batches to shuffle the entrants with the seed.
5. For each round, the keeper or owner calls `startRound` once it is due, then `resolveMatches` in
   batches once its random word arrives. Every match is a coin flip. The loser rolls
   once: under the death chance it falls and goes to `0x…dEaD`; under death plus
   prison it is safe-transferred to the Forgotten Prison auction (set at deployment)
   as auction stock; otherwise it is freed and claimable. If the prison refuses a
   Warrior, for example after its auction closes, that Warrior is freed instead, so
   a round always resolves. Winners never roll.
6. After the final, the champion is recorded for the Hall of Champions and claimable.

### Opening Bloodbath

When round one includes byes, the first full round becomes eligible 15 minutes
after the last batch of play-ins resolves. With 33 entrants this means one
play-in followed by 16 fights. With 48 entrants it means 16 play-ins followed
by 16 fights. A power-of-two field starts with a full round. Every full round
uses the configured interval before the next round. The one-hour configuration
minimum still applies to that interval.

Each round requires a separate oracle response. The keeper follows `nextRoundAt`.
Anyone can advance a move once it is overdue by `MOVE_GRACE`.

Death and prison chances are indexed by rounds remaining: final, semifinals,
quarterfinals, round of 16, and every earlier round; in each, death plus prison is at
most 100%. The proposed odds are death 30%, 20%, 15%, 10%, 5% and prison 20%, 15%,
10%, 5%, 5%.

### Safety valves

- `abortStalledSeason` (anyone): after 7 days without progress (sign-up never closed,
  randomness never arrived, or a due round never started).
- `abortSeason` (owner): only during sign-up or between rounds, never while
  randomness is requested or revealed.
- `rescueStray` (owner): returns Warriors sent with a plain transfer that never entered.

After any abort or cancellation, every Warrior still entered is claimable by its entrant.

## Build and test

Use Foundry v1.8.7, Python 3.9+, and Bulloak 0.8.1. In this directory:

```sh
make deps
cargo install bulloak --version '=0.8.1' --locked --root .tools
make check
```

`make deps` downloads Solidity sources pinned by version and SHA-256 in
`dependencies.lock.json` into the ignored `lib/` directory.

Every step runs in caller-sized batches, so field size never pushes a transaction
past the block gas limit. The largest batch in a 1,024-Warrior season (256 shuffle
steps or 128 matches) uses about 10M gas; see `test_MaxSeasonFitsInBlocks`. A full
Warriors field (16,000) means more batches, not bigger ones.

## Deploying

Copy `.env.example` to `.env` and fill it in. Both scripts refuse to run
against anything but Ethereum mainnet's contracts; dry-run each one first by
leaving out `--broadcast`.

1. Create a Chainlink VRF V2.5 subscription, fund it with ETH, and set
   `VRF_SUBSCRIPTION_ID`.
2. Deploy, signing with the deployer's Ledger:

   ```shell
   forge script script/DeployMuscleMountain.s.sol --rpc-url mainnet --broadcast --ledger --sender <deployer>
   ```

3. Add the printed address as a consumer of the VRF subscription, and verify
   the source on Etherscan.
4. Set `MUSCLE_MOUNTAIN_ADDRESS`, `SIGNUP_START` and `KEEPER_ADDRESS`, then
   create the event; the script also makes that wallet the keeper. If
   the owner is a Safe, run it without `--broadcast` and propose the printed
   transaction from the Safe:

   ```shell
   forge script script/CreateSeason.s.sol --rpc-url mainnet --broadcast --ledger --sender <owner>
   ```

5. Point the site and the keeper at the address (`MUSCLE_MOUNTAIN_ADDRESS`).

`test/fork/MainnetLaunch.t.sol` runs both scripts against the real Warriors,
Chainlink coordinator and Forgotten Prison, and hands real losers to the prison.

## Invariant tests

`test/Invariant.t.sol` drives the contract through random sequences of entries,
pull-outs, every season step in random batch sizes, claims, owner aborts and
reschedules, stray transfers and prison shutdown, and checks after every step
that:

- the contract holds exactly the Warriors still owed to someone, plus strays,
  and each Warrior's holder matches its fate (burned, imprisoned or held);
- no stranger can pull out or claim a Warrior, the owner cannot take an entered
  one, and a Warrior is claimable exactly when it should be;
- the wallet recorded for a Warrior never changes;
- burn, prison and champion tallies match the entrants;
- only the latest season can be live and every earlier one was aborted;
- during sign-up the countdown runs exactly when the field is at the minimum.

`FOUNDRY_PROFILE=deep forge test --match-path test/Invariant.t.sol` runs a
longer search.

## Not yet included

- Memorial and champion trophy token contract
