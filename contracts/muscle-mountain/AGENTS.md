# Muscle Mountain contracts

Before writing Solidity or shipping anything onchain, read https://ethskills.com/SKILL.md
and the applicable linked guidance. Keep this as a standalone Forge project.

- Use multiline NatSpec (`/** ... */`) throughout authored Solidity. Keep the contract overview high-level and document behavior, permissions, parameters, and returns on individual functions.
- Unit tests use Bulloak: maintain `.tree` specifications alongside `.t.sol` implementations.
- Use `require(condition, CustomError())` for validation rather than `if` / `revert` guards.
- Run `make check` (Bulloak structure, formatting, unit and fuzz tests).
- Never deploy, fund a subscription, or broadcast a transaction without user authorization.
- Never add an admin-selected winner, seed, pairing, death, reroll, or mutable coordinator.
- The owner may never move an entered Warrior except by aborting, which only makes it claimable by its entrant. Owner aborts stay limited to times with no randomness requested or revealed.
- Only losers roll (death, Forgotten Prison, or freedom); a winner always advances. Death and prison odds
  are fixed per season at creation. A prison refusal must free the Warrior, never block a round.
- The tournament is one-time: never allow a new season after one has finished. Entry has no per-wallet or total cap; keep every step batched so field size cannot exceed block gas.
- Every season-advancing call (close sign-up, seed, start round, resolve, stall abort) stays permissionless.
- Burn or imprison Warriors only after all state changes and events of the call, and keep batch sizes
  bounded.
