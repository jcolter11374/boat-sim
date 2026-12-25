# A new player's crossing, after the redesign (25 Dec 2026)

**Why.** John, 25 Dec 2026: the game "seems confusing and hard". The new look (PRs 692 to 697) does
not by itself show whether that is fixed, so whole crossings were played as somebody who has never
seen the game, on the build with PRs 696 and 697 in it, keeping a diary of every card, tip and note.

**How to repeat it.** `sea3d/tools/qa/new-player-diary.mjs [first|last|careful] [folder] [rt|6|24|96] [minutes]`
(needs a build in dist and, in a cloud thread, PYODIDE_DIR). A whole crossing takes about 6 minutes
on Fast or Skip ahead. It judges nothing: read the diary and the pictures. Launch day 23 Apr 2020.

**Found and fixed, worst first.**

| Found | Now |
| --- | --- |
| **The game stopped and did not say how to go on.** On day 21.6 the backup computer breaks and the clock stops. The simple view showed a note and an unlit play button, with "Skip ahead" still gold. Both test runs sat there until they timed out, over 3 minutes. | The note has a gold "Carry on" button, the play button is gold while stopped, and "Skip ahead" is not. |
| At that moment the band read "Boat: Everything working". | "Backup computer: not working". |
| **On Fast or Skip ahead there was no decision for 27 of 54 days.** The first choice is looked for after each run of the simulator, and at those speeds the runs are 24 hours long, so half the looks were never made. At the usual speed it came on day 2.9. | Day 2.9 at Fast and at Skip ahead too: runs are 9 hours, as at the usual speed, until it has been asked or day 5 is past. |
| **The same night question every other evening.** After "Push: 80%" the power went back to 80% each morning, even with the battery at 4%. Five "ease off?" cards in nine days, and 140 km lost. | Under 30% battery the high power is not put back. A push from the autopilot goes back to the autopilot; an order of your own is kept, at 25%. The note says so. |
| A breakdown was told twice: when the clock stopped and again when it went on. | Once. |
| 14 of 34 notes in the first run asked nothing of the player: 8 on the ghost being knocked flat, 6 on the battery level. | In the simple view these go to the log on the map only. |
| Notes said "Open Orders"; the simple view's button is "Steer". | They name the button on the screen. |
| "Your order stands" to a player who had given no order. | "She holds her course on the autopilot". |

**After the fixes**, two whole crossings: always the first option, on Fast, 13 decisions, finished in
56.4 days, "You reached Portugal. The autopilot was 2.0 days quicker."; always the last option, on
Skip ahead, 4 decisions, 54.4 days, "You reached Portugal, level with the autopilot."

**This changes how a voyage can go** for a player on Fast (one more early choice) and after a push
with a low battery. The simulator itself, the ghost and saved voyages' orders are untouched.

**Checked:** `npm run test:unit` 739 pass, 0 fail (new tests for the morning rule, the first-days
runs and the quiet notes); `tsc --noEmit` clean; `sea3d/tools/qa/simple-view.mjs` 24 of 24.

**Independent review, fixed.** The first version, meant to tell a breakdown once, also dropped a second part
broken by the same wave, and the gentler words for a knockdown just after the start. "Carry on"
could pause a clock the player had already restarted. "Back on the autopilot" also took over from
a player who had chosen the route themselves. The warning at the battery's reserve was hidden with
the routine battery notes. All five are put right, and a breakdown both boats share says so.

**Not done.**

- With a heading of your own at 25% and a battery that stays low, the night question can still come
  back, at most every other day.
- The "jump ahead" buttons in the Steer panel still tell a breakdown twice.
- A player who always stays on the autopilot has only 4 decisions, with none between days 3 and 27.
- One launch day, one boat, software graphics. No real person new to the game has tried it.
