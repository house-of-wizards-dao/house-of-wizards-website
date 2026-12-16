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
- Only losers roll for death; a winner always advances. Death odds are fixed per season at creation.
- Every season-advancing call (close sign-up, seed, start round, resolve, stall abort) stays permissionless.
- Burn Warriors only after all state changes and events of the call, and keep batch sizes bounded.
