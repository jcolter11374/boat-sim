# Two phrases that misled a new player (18 Dec 2026)

From finding 5 of the new-player playtest (docs/qa/new-player-playtest-2026-12.md).

1. **"Calm" launch day.** The Set sail card's pill "Calm, 23 Apr 2020" names the weather at the
   drop (waves 0.9 m, `helm/setsail.ts`), but that crossing later has waves to 5.9 m and eight
   knockdowns. The pills now read "Calm start" and "Rough start", with you steering
   (`CARD_WORDS.when`) and with the autopilot (`AUTO_DAY_WORDS`). "Rough start" is the phrase the
   card's own warning line already used. Seen on the built page at 1,280 px: both pills and "Pick a
   day..." still fit on one row (`screens/new-player-playtest-2026-12/launch-day-words.png`).
2. **"Crossed the race's finish line".** The race's eastern line runs about 4,000 km from 55 N to
   25 N (`runner/arrival.py` EAST_LINE) and only the 25 km round the target is a finish. In the
   playtest the note came on day 56.3 with 1,500 km still to go, and read as "she has finished". It
   now reads "Crossed the race's long finish line. Only the part within 25 km of the target, west of
   Lisbon, counts as a finish" (`replay/data.ts`). The note has not been seen in a replay since the
   change. The finish rule itself is untouched.

After the independent review (nothing broken): crossing the long line no longer sounds the arrival
horn in the helm or shows in the good-news colour; only reaching the target does.

Not done: the finish at night (a black screen with a few lights). That is a picture, and cloud
browsers have no graphics card, so it needs looking at on John's PC before anything is changed.

Unit tests: 725 pass, 0 fail (one new, `whoSteers.test.ts`). `tsc --noEmit` clean.
