# Battle of Muscle Mountain

Standalone Forge project for the Battle of Muscle Mountain: a one-time, idle,
single-elimination tournament for Forgotten Runes Warriors. No frontend
integration or onchain deployment is included yet.

Read [ethskills](https://ethskills.com/SKILL.md) before changing Solidity or deploying.

## How the tournament works

The tournament is held once. Internally it is a "season": if a season is cancelled
for too few entrants or aborted, the owner may schedule it again, but once a season
finishes with a champion `createSeason` reverts with `EventHeld` forever.

1. The owner schedules the season with fixed rules: sign-up window, round spacing,
   minimum entrants, and death chances by round. There is no cap on entrants.
2. Holders enter by safe-transferring Warriors to the contract during sign-up, as
   many as they like, and may withdraw any of them until sign-up ends.
3. Anyone calls `closeSignup`. Below the minimum, the season is cancelled and every
   Warrior is claimable. Otherwise the bracket is sized to the next power of two
   (the gap filled with first-round byes) and a Chainlink VRF seed is requested.
4. Anyone calls `seedBracket` in batches to shuffle the entrants with the seed.
5. For each round, anyone calls `startRound` once it is due, then `resolveMatches` in
   batches once its random word arrives. Every match is a coin flip. The loser rolls
   against that round's death chance: a fallen Warrior goes to `0x…dEaD`, a survivor
   becomes claimable. Winners never roll.
6. After the final, the champion is recorded for the Hall of Champions and claimable.

Death chances are indexed by rounds remaining: final, semifinals, quarterfinals,
round of 16, and every earlier round. The proposed odds are 50%, 35%, 25%, 15%, 10%.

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

## Not yet included

- Memorial and champion trophy token contract
- Deployment script (fork tests exist but need `MAINNET_RPC_URL`)
- Invariant tests
