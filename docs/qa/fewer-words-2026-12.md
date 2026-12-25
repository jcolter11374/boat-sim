# Fewer words (25 Dec 2026)

**Why.** John, 25 Dec 2026: the game "seems confusing and hard". The design review
(docs/qa/design-review-2026-12.md, finding 5) found that words pile up: each past fix added a
sentence. This is the last piece on that list.

**What changed.** 22 passages were shortened, words only. About 160 words net came off passages
that held about 584. Every number a choice depends on is still there: wind, waves, battery, kilometres
gained, distances and the odds of a gamble.

| Where | Before | After |
| --- | --- | --- |
| Goal tip | "...A second boat, the ghost, makes the same crossing on autopilot: arrive ahead of it for a bonus." | "...Arrive ahead of the ghost, the same boat on autopilot, for a bonus." |
| First tips (time, decision, steering) | Three to five sentences each | Two to four |
| Storm card | "at the peak here, wind up to X and waves up to Y. A small boat can be knocked flat in that, and each knockdown can break a part or lose her. What will you do?" | "at its peak, wind up to X and waves up to Y. That can knock her flat, and each knockdown can break a part or lose her." |
| Push card | "Navigator's check: the battery is at 97%. At 50% power she'd pull ahead..., but the battery would drop to 42%." | "At 50% power she'd pull ahead..., but the battery would drop from 97% to 42%." |
| Hand-back, route and Azores cards | Opened with "Navigator's check:" | Start with the fact |
| Gamble card | Said twice that a forecast can be wrong | Says only the odds: 7 times in 8 |
| Arrival card, results card, Boatyard and Leaderboard intros | One extra sentence each | Cut |

**Lost on purpose.** The arrival card no longer mentions the lighthouse and the hills.

**Independent review, fixed.** The first cut made the Azores card wrong: it gave the distance to
the fishing waters as the distance to the islands (100 km said, 258 km true, in one case). It now
names the waters and their 150 km range again. Also put back: "not on the autopilot" and "the
forecast says" on the hand-back card, "she'd hold that heading for days" on the gamble card, that
an arrow key takes her off the autopilot, and "the finish line off Portugal" in the goal. The
Leaderboard intro is set from `sea3d/src/challengeBoard.ts`, so the first change never showed.

**How it was checked** (cloud thread): `npm run test:unit` 737 pass, 0 fail, with the tests that
quote these words updated; `tsc --noEmit` clean; before the review fixes, `sea3d/tools/qa/simple-view.mjs` 24 of 24;
`sea3d/tools/qa/boatyard-phone.mjs` 20 of 20; `sea3d/tools/qa/first-crossing.mjs`
41 checks pass, one phone check skipped itself (no second decision came up in the wait).

**Not done.** The longer explanations behind "i" buttons, "How to read this" on the Leaderboard and
"More ways to sail" are as they were: a player opens those to read more. The Race page too.
