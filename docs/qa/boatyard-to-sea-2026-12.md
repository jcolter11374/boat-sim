# The Boatyard leads to sea, and "Play again" starts quietly (18 Dec 2026)

From finding 6 of the new-player playtest (docs/qa/new-player-playtest-2026-12.md).

1. **"Take her to sea" in the Boatyard.** The only link out of the Boatyard's build panel was "Watch a
   voyage"; "Sail it yourself" appears only in the result of a six-launch test, which takes a few
   minutes. The panel now has "Take her to sea" above "Watch a voyage" at all times
   (`sea3d/boatyard.html`, `src/boatyard.ts`). It does what "Sail it yourself" does: the design on the
   stand becomes the player's boat and the sailing screen opens with her. Seen on the built page: the
   link is there, a click lands on the Set sail card with "My boat: Our kayak"
   (`screens/new-player-playtest-2026-12/boatyard-take-her-to-sea.png`). Not tried with a changed
   design or with another boat already saved.
2. **The Orders panel no longer opens by itself for a player who has finished a crossing.** On a first crossing it has
   stayed shut since PR 672. For anyone who had played before it still slid open a few seconds into
   every crossing, "Play again" included, with its coach line, dial, buttons, slider and forecast.
   Now a returning player gets the goal card and the key hint, and opens Orders from its tab
   (`helm.ts`). Seen on the built page with a browser that had finished crossings: 22 s after Set
   sail the panel was shut and the key hint was showing. Other ways of sailing (base station,
   challenges, shared games, watching) are unchanged. `tools/qa/first-crossing.mjs` check 6 now
   expects the panel shut; that script was not run here.

After the independent review:

- Saving a boat marks a browser as having played, so a brand-new player who came by "Take her to
  sea" would have got neither the first-crossing tips nor the panel. The panel now stays shut only
  for someone who has finished a crossing (`finishedACrossing()`); anyone else gets what they got
  before.
- "Take her to sea" replaces a boat already saved. Where another boat is saved, a line under the
  link now says "She becomes your boat, in place of (its name)", as "Sail it yourself" does.
- The check above used a browser that already had this boat saved, so the brand-new path and the
  new line have not been seen on a page.

Not done from finding 6: the Boatyard's trade names for parts, Practice teaching a different boat,
and the Leaderboard having no place for a finished crossing. Those are bigger pieces.

Unit tests: 725 pass, 0 fail; `tsc --noEmit` clean. No new unit test: both changes are page wiring.
