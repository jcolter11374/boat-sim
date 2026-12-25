# Reaching Portugal is the win (25 Dec 2026)

**Why.** John, 25 Dec 2026: "the game seems confusing and hard". The design review
(docs/qa/design-review-2026-12.md, finding 3) found the goal itself made it hard: the goal card
said "Beat the autopilot to Portugal", and a player who crossed an ocean a day behind the
autopilot was told "The autopilot beat you". Finishing never counted as a win. John chose, on a
decision card: **reaching Portugal is the win, and beating the autopilot is a bonus on top.**

**What changed.** Words only. The simulator, the finish rule (Microtransat, 25 km round the
target west of Lisbon) and the card it returns (`verdict`, `margin_days`) are untouched.

| Where | Before | After |
| --- | --- | --- |
| Goal card (returning player), `sea3d/helm.html` | "Beat the autopilot to Portugal." / "It's sailing the same boat, from the same start." | "Sail her to Portugal." / "Get there and you've won. Arrive ahead of the autopilot for a bonus." |
| First-crossing goal tip, `goalWords` in `sea3d/src/helm/guide.ts` | "...Your job is to get there before it." | "Get her there and you have won. A second boat, the ghost, makes the same crossing on autopilot: arrive ahead of it for a bonus." |
| Help panel, `sea3d/helm.html` | "Finish more than a day ahead of it to win; within a day is a draw..." | "Reaching Portugal is the win. Finishing more than a day ahead of the ghost is a bonus on top; within a day counts as level..." |
| Results headline, `headline` in `sea3d/src/helm/story.ts`: finished ahead | "You beat the autopilot by 2.3 days." | "You reached Portugal, 2.3 days ahead of the autopilot." |
| finished behind | "The autopilot beat you by 1.1 days." | "You reached Portugal. The autopilot was 1.1 days quicker." |
| finished within a day | "Level with the autopilot: within a day." | "You reached Portugal, level with the autopilot." |
| finished, autopilot did not | "You made it to Portugal, and the autopilot didn't." | "You reached Portugal, and the autopilot didn't." |

Headlines for a crossing that did not finish are as they were.

**How it was checked** (cloud thread, software graphics, build of main 3d03e81 plus this change):

- `npm run test:unit`: 737 pass, 0 fail (story and guide tests updated to the new words).
- `tsc --noEmit`: clean.
- `sea3d/tools/qa/first-crossing.mjs`: the two goal checks failed on the old expectation, then
  pass after the script was updated to look for "you have won" and "for a bonus".

**Independent review (25 Dec), fixed:** the Set sail card's "Who steers: You" line said "race
the ghost to Portugal"; it now says "get her to Portugal". The arrival banner named a lead of under
a day ("0.4 days ahead of the ghost!") just before the results card called the same finish level;
the banner now names the lead only when it is more than a day. The reviewer checked the simulator
(src/boatsim/sandbox/helm.py) and found no case where the new headline says something false.

**Not done.**

- The results card's big number still reads "+2.3 days ahead of the ghost" or "behind the ghost";
  that is the bonus stated as a fact and was left.
- Race two designs (`race.html`, `raceSource.ts`) still has a winner and a draw: that page is a race.
- No one has played a whole crossing to the new results headline in a browser; the headline is
  covered by the unit tests only.
- Nothing rewards the bonus beyond the words (no badge or record). The Leaderboard still lists
  "Your crossing" as before.
