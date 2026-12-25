# Fewer words (25 Dec 2026)

**Why.** John, 25 Dec 2026: the game "seems confusing and hard". The design review
(docs/qa/design-review-2026-12.md, finding 5) found that words pile up: each past fix added a
sentence. This is the last piece on that list.

**What changed.** 22 passages were shortened, words only. The changed passages went from 584 words
to about 410. Every number a choice depends on is still there: wind, waves, battery, kilometres
gained, distances and the odds of a gamble.

| Where | Before | After |
| --- | --- | --- |
| Goal tip | "...A second boat, the ghost, makes the same crossing on autopilot: arrive ahead of it for a bonus." | "...Arrive ahead of the ghost, the same boat on autopilot, for a bonus." |
| First tips (time, decision, steering) | Three to five sentences each | Two to four |
| Storm card | "at the peak here, wind up to X and waves up to Y. A small boat can be knocked flat in that, and each knockdown can break a part or lose her. What will you do?" | "wind up to X, waves up to Y. That can knock her flat, and each knockdown can break a part or lose her." |
| Push card | "Navigator's check: the battery is at 97%. At 50% power she'd pull ahead..., but the battery would drop to 42%." | "At 50% power she'd pull ahead..., but the battery would drop from 97% to 42%." |
| Hand-back, route and Azores cards | Opened with "Navigator's check:" | Start with the fact |
| Gamble card | Said twice that a forecast can be wrong | Says it once, with the odds: 7 times in 8 |
| Arrival card, results card, Boatyard and Leaderboard intros | One extra sentence each | Cut |

**Lost on purpose.** The Azores card no longer says how near the islands the fishing boats work;
the "Go round" option's tooltip still does. The arrival card no longer mentions the lighthouse
and the hills.

**How it was checked** (cloud thread): `npm run test:unit` 737 pass, 0 fail, with the tests that
quote these words updated; `tsc --noEmit` clean; `sea3d/tools/qa/simple-view.mjs` 24 of 24;
`sea3d/tools/qa/boatyard-phone.mjs` 20 of 20; `sea3d/tools/qa/first-crossing.mjs`
41 checks pass, one phone check skipped itself (no second decision came up in the wait).

**Not done.** The longer explanations behind "i" buttons, "How to read this" on the Leaderboard and
"More ways to sail" are as they were: a player opens those to read more. The Race page too.
