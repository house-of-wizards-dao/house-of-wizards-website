# King of the Mountain

Standalone Forge project for King of the Mountain, the Muscle Mountain event: a one-time, idle,
single-elimination tournament for Forgotten Runes Warriors. The site's pages live in
`src/app/magic/muscle-mountain` and the keeper in `scripts/muscle-mountain-keeper.ts`,
both at the repository root. The contract has not been deployed yet.

Read [ethskills](https://ethskills.com/SKILL.md) before changing Solidity or deploying.

## How the tournament works

The tournament is held once. Internally it is a "season": if a season is aborted, the
owner may schedule it again, but once a season finishes with a champion `createSeason`
reverts with `EventHeld` forever. A season is never cancelled for too few entrants:
sign-up simply stays open until the minimum is reached or the owner aborts.

1. The owner schedules the season with fixed rules: sign-up start, round spacing,
   minimum entrants, and death and prison chances by round. There is no cap on entrants.
   The contract refuses a minimum below 32, which is what `CreateSeason.s.sol` uses.
2. Holders enter by safe-transferring Warriors to the contract during sign-up, as
   many as they like, and may withdraw any of them until the field reaches the minimum.
   From that moment every entry is final, including later ones, and a 24-hour countdown
   to the end of sign-up starts. Nothing can restart it. Someone else can enter a
   Warrior for its holder only as described under Entering for a holder.
3. The keeper or owner calls `closeSignup` once the countdown ends. The bracket is sized to the next power of two
   (the gap filled with first-round byes) and a Chainlink VRF seed is requested.
4. The keeper or owner calls `seedBracket` in batches to shuffle the entrants with the seed.
5. For each round, the keeper or owner calls `startRound` once it is due, then `resolveMatches` in
   batches once its random word arrives. Every match is a coin flip. The loser rolls
   once: under the death chance it falls and goes to `0x…dEaD`; under death plus
   prison it is safe-transferred to the Forgotten Prison auction (set at deployment)
   as auction stock; otherwise it is freed and claimable. If the prison's
   auction has closed, that Warrior is freed instead, so a shutdown cannot block a
   round. If the prison refuses while its auction is open, the call reverts with
   `PrisonBusy`: that happens when someone settles from inside one of the prison's own
   calls, which must not free prisoners. Winners never roll.
6. After the final, the champion is recorded for the Hall of Champions and claimable.

### Entering for a holder

Two kinds of wallet can enter a Warrior they do not hold. The Warrior is always
recorded for its holder, who alone can withdraw or claim it.

- An ERC-721 operator, approved for the token or the collection, safe-transfers the
  Warrior from the holder as usual.
- A Delegate.xyz delegate (v1 or v2, for the wallet, the collection or the token) calls
  `enterFor`. A delegation cannot move an NFT, so the holder must also approve the
  tournament on the Warriors contract. Grants limited to specific rights are ignored.

Both are checked live, so a sale or revocation ends them at once. `entryAccess` reports
which route, if any, a wallet has. The registry addresses are fixed for mainnet.

### Opening Bloodbath

When round one includes byes, the first full round becomes eligible 15 minutes
after the last batch of play-ins resolves. With 33 entrants this means one
play-in followed by 16 fights. With 48 entrants it means 16 play-ins followed
by 16 fights. A power-of-two field starts with a full round. Every full round
uses the configured interval before the next round, except the semifinals: the final
waits twice the interval, so the finalists are well rested. The proposed interval is
one day, which gives the final two. The one-hour configuration minimum still applies
to that interval.

Each round requires a separate oracle response. The keeper follows `nextRoundAt`.
Anyone can advance a move once it is overdue by `MOVE_GRACE` (24 hours).

Death and prison chances are indexed by rounds remaining: final, semifinals,
quarterfinals, round of 16, and every earlier round; in each, death plus prison is at
most 100%. The proposed odds are death 30%, 20%, 15%, 10%, 5% and prison 20%, 15%,
10%, 5%, 5%.

### Safety valves

- Overdue moves (anyone): 24 hours after a move is due, anyone may make it, so the
  event can finish without the owner or keeper. The results are the same whoever calls.
- `abortStalledSeason` (anyone): after 7 days without progress (sign-up never closed
  after its countdown, randomness never arrived, or a due round never started). Once
  randomness has arrived it cannot be aborted, only applied. A randomness request
  cannot be retried, so one that never arrives ends the season this way.
- `abortSeason` (owner): only during sign-up or between rounds, never while
  randomness is requested or revealed.
- `rescueStray` (owner): returns Warriors sent with a plain transfer that never entered.

After any abort, every Warrior still entered is claimable by its entrant. An abort does
not undo earlier rounds: fallen Warriors stay burned and imprisoned ones stay in the
prison's auction.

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

Copy `.env.example` to `.env` and fill it in. Both scripts refuse to run unless
the chain, the contracts and the VRF settings match `script/Mainnet.sol`; dry-run
each one first by leaving out `--broadcast`. Deploy from a clean checkout: the
script uses whatever source is in the folder.

The commands below sign in a browser wallet such as Rabby. With a Ledger, use
`--ledger` in place of `--browser`.

1. Create a Chainlink VRF V2.5 subscription from the owner's wallet and set
   `VRF_SUBSCRIPTION_ID`. The contract can never change it.
2. Deploy:

   ```shell
   forge script script/DeployMuscleMountain.s.sol --rpc-url mainnet --broadcast --browser --sender <deployer>
   ```

3. Add the printed address as a consumer of the VRF subscription, fund the
   subscription with ETH, and verify the source on Etherscan. Chainlink answers only
   while the balance is above about 0.1 ETH, so keep it well over that to the final.
4. Set `MUSCLE_MOUNTAIN_ADDRESS`, `SIGNUP_START` (check it with
   `date -u -d @<seconds>`) and `KEEPER_ADDRESS`, then create the event; the script
   also makes that wallet the keeper. It refuses if the subscription is not ready. If
   the owner is a Safe, run it without `--broadcast` and propose the printed
   transaction from the Safe:

   ```shell
   forge script script/CreateSeason.s.sol --rpc-url mainnet --broadcast --browser --sender <owner>
   ```

5. Set the address in `src/config/muscle-mountain.ts` for the site and in the
   repository variable `MUSCLE_MOUNTAIN_ADDRESS` for the keeper.
6. Set the repository variable `MUSCLE_MOUNTAIN_KEEPER` to `on` and run the
   "Muscle Mountain keeper" workflow once from `main`. Each run lasts five hours and
   starts the next, until the event ends. If no run is in progress, start it again by hand.

`test/fork/MainnetLaunch.t.sol` runs both scripts against the real Warriors,
Chainlink coordinator and Forgotten Prison, and hands real losers to the prison.

## Invariant tests

`test/Invariant.t.sol` drives the contract through random sequences of entries,
delegated entries, pull-outs, every season step in random batch sizes, claims, owner aborts and
reschedules, stray transfers and prison shutdown, and checks after every step
that:

- the contract holds exactly the Warriors still owed to someone, plus strays,
  and each Warrior's holder matches its fate (burned, imprisoned or held);
- no stranger can enter, pull out or claim a Warrior, a delegate can only enter one the
  holder approved, the owner cannot take an entered
  one, and a Warrior is claimable exactly when it should be;
- the holder recorded for a Warrior never changes;
- burn, prison and champion tallies match the entrants;
- only the latest season can be live and every earlier one was aborted;
- during sign-up the countdown runs exactly when the field has reached the minimum, and
  no Warrior can be pulled out once it does.

`FOUNDRY_PROFILE=deep forge test --match-path test/Invariant.t.sol` runs a
longer search.

## Not yet included

- Memorial and champion trophy token contract
