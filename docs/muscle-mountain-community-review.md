# Muscle Mountain community experience review

Reviewed `4df9c78` on December 19, 2026. The biggest opportunity is the moment after the fight. The event gives each Warrior an entrance, a record and a poster, but a holder can watch their only Warrior burn and leave without discovering the tribute.

## What to keep

- The entry review names the Warrior, explains the permanent risk, separates the coin flip from the loser's odds and requires a deliberate acknowledgement.
- The walkouts draw on real equipment and companions. The made-up gym stats and commentary fit the setting.
- A spectator can follow a Warrior without connecting a wallet. I followed an opponent, saved a fallen Warrior's poster and confirmed a follow survived a reload. The normal final invitation lets a spectator watch before seeing the Hall.

## First changes I'd make

These are recommendations for the next pass. Each uses information already available in the browser. None requires a new transaction, an external lore service or paid artwork.

### 1. Give a fallen Warrior a real farewell

In the 32-Warrior draw, Gligamesh #1 entered with the Sword of Babylon, fought Abaddon Lopper of Atlantis and burned. The standalone replay stopped on “Gligamesh got absolutely cooked. Gone forever.” Both fighter names were disabled. “Show results and claims” took me back to the same unseen fight. I had to reveal results again and tap the portrait with no visible hint that it opens a record to find the tribute, poster and opponent follow button.

Keep the jokes during the fight. After the roll, give the titan the last word. For example, *“Gligamesh fell to Abaddon Lopper of Atlantis in the Round of 32. The titan carved the Sword of Babylon beside his name.”* Show **Burned permanently** in plain language. Offer **View tribute**, **Save poster** and **Follow Abaddon**. Give the holder a reason to watch the next round. Use the same inscription on the memorial, record and poster. On a final, name and crown the winner alongside the loser's outcome. My final replay ended with the loser's bruised ego and no written champion announcement.

**Check** · A shared fight link reveals neither outcome before the roll. Afterward either record is reachable directly, even without a wallet or from the archive. A zero-win Warrior gets a specific tribute. If the art fails, the name and record still work.

**Start in** [live-view.tsx](../src/app/magic/muscle-mountain/live/live-view.tsx#L351), [fight-night.tsx](../src/app/magic/muscle-mountain/live/fight-night.tsx#L245), [warriors.ts](../src/lib/muscle-mountain/warriors.ts) and [poster.tsx](../src/app/magic/muscle-mountain/live/poster.tsx).

### 2. Make registration and claims easy to verify

During sign-up I opened The Emissary #0 from My Warriors. The URL changed to `?season=1&warrior=0` and the page said “No climb found for Warrior #0 in this draw.” The Warrior was registered. The lookup requires a bracket that does not exist yet. Show the registered portrait, **Entered · Waiting for the draw**, and the withdrawal deadline. Reserve the missing-entry message for an absent ID.

With eight Warriors after three rounds, I had one still climbing, six available to claim and one in Prison. After revealing the recap the first claim was about 1,527 pixels below the start of My Warriors on mobile. When I dismissed the recap and the quarterfinal settled, all six existing claim buttons were hidden behind the new recap. The underlying claims were intact. Two of my Warriors fought each other, so two separate watch links opened the same fight.

Keep a **Claims** shortcut available above the recap. Keep already revealed rows accessible while new results are hidden. Offer a deliberate reveal for new claims, then group claimable Warriors first. Combine same-wallet fights into one replay link with both names.

**Check** · An entered Warrior opens correctly before the draw. After a new fight, previously revealed claims remain reachable without revealing the new result. A same-wallet fight appears once in the watch list and in both individual histories.

**Start in** [live-view.tsx](../src/app/magic/muscle-mountain/live/live-view.tsx#L348) and [my-warriors.tsx](../src/app/magic/muscle-mountain/live/my-warriors.tsx#L267).

### 3. Let spectators catch the opening fight

In the 33-Warrior fixture, I stayed at the top of a 390 × 844 page during the 15-minute break. After 19.5 seconds, the replay below the screen had already finished. Its heading was around 1,102 pixels down. It said “That's the whole Round of 64.” There had been exactly one fight. During playback, Find your Warrior was about 3,675 pixels down on mobile and 2,580 on desktop, after a wallet prompt and the upcoming matchups.

Put **Watch the play-in** and **Find a Warrior** by the countdown, with “No wallet needed to watch or follow.” Use **Opening play-in** consistently for this fight. Start the embedded replay when the stage is visible or on a deliberate play action. Keep standalone replay links quick to start.

**Check** · Wait 20 seconds at the top on mobile, then start the replay. Both walkouts should still play. A disconnected visitor can find a friend by ID from the first screen.

**Start in** [fight-night.tsx](../src/app/magic/muscle-mountain/live/fight-night.tsx#L373) and [live-view.tsx](../src/app/magic/muscle-mountain/live/live-view.tsx#L537).

### 4. Protect the surprise across visits

On both mobile and desktop I searched for #10, followed Bellicina, closed the card and refreshed. Closing the card had put `results=1` in the URL. When the season finished, the Hall revealed the champion automatically. Visiting the plain live URL offered the intended choice. Separately, connecting a simulated holder for the first time after a loss exposed the burn immediately. Replaying on a returning browser did not advance the unseen fight.

Restore the prior view when closing a card. Only set the results flag when someone explicitly asks for results. Offer **Watch first** on a new device and remember completed replays per wallet, season and fight. Keep **Show results and claims** available. Avoid sorting hidden fights by who advanced.

**Check** · Following and reloading before the final still leads to the invitation. A first-time viewer can opt into results. Finishing a replay advances to the next unseen bout without exposing later outcomes or hiding existing claims.

**Start in** [live-view.tsx](../src/app/magic/muscle-mountain/live/live-view.tsx#L329) and [my-warriors.tsx](../src/app/magic/muscle-mountain/live/my-warriors.tsx#L280).

## Commentary polish

I ran the existing signature, entrance and tribute functions across the 16,000 local records. Every Warrior had a signature. There were 15,568 distinct entrance strings including names, yet 15,397 Warriors used the strike animation. The other 487 guarded and 116 flexed. The tribute function returned 52 different lines. All 4,603 Warriors without companions shared one line.

The easiest writing improvements are to use the full title for The Emissary and The Green Knight (currently “The raises…” and “The swings…”), vary repeated entrances by round and use a Warrior's gear when there is no companion. Keep each replay deterministic. Reuse the existing motions. [Entrance script](../src/app/magic/muscle-mountain/live/fight-script.ts#L59) · [Signature selection](../src/lib/muscle-mountain/signatures.ts)

## Repeating the walkthrough

This was a local product review with simulated participants. It did not collect community feedback or test production wallet confirmations. Chrome used a read-only mock provider for holders, no wallet for spectators, local stand-in art and the app's real bracket and narration code. No transactions were sent.

Use the [browser rehearsal fixtures](../tests/e2e/muscle-mountain.spec.ts) with ascending IDs from zero, seed word 7, proposed odds and round words starting at 26 and increasing by 17. Use the normal 15-minute play-in interval for the timing check. Set the wallet owner to the same lowercase address on the indicated IDs. The browser walkthrough used temporary local scripts. The cases above are proposed regression tests.

| Journey | Draw | Steps |
| --- | --- | --- |
| Only Warrior | 32, own #1 | Connect before round one, settle it, watch from the recap, return, open the record and save the poster. Repeat on a clean browser after settlement. |
| Several Warriors | 33, own #0–7 | Inspect a registered card before the draw. Advance through round three, reveal and dismiss the recap, then settle round four. |
| Spectator | 33, disconnected | Use 390 × 844 and 1280 × 844. After the play-in, search #10, follow, close, reload and finish the draw. Compare with a fresh visit to the live page. |
