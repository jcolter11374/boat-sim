# "Something is caught on her": measured, not built as a decision; the game now says when it has gone (19 Dec 2026)

## Why

The second of three ideas for more decisions in a quiet crossing
(`docs/qa/sprint-for-the-line-2026-12.md`): when fishing line or seaweed catches on the boat, ask the
player what to do. Measured first, as the sprint was.

## What the simulator does

`vessel/hazards.py`: a snag starts on 3 days in 1,000 (twice that in the Gulf Stream and the
Sargasso, three times within 100 km of land), multiplies her drag by four, and works loose at a rate of
0.5 a day (about 4 chances in 10 each day). The comment there says that rate already allows for the boat running her motors
backwards by herself to shed it. So "stop and shake it off" is not a choice the player could add
without counting the same thing twice, and its odds would be a guess on top of a guess.

## How often, and for how long

`scripts/qa/snags_per_crossing.py`: our kayak on the autopilot, breakdowns on, every launch day the
game offers (80, April to June 2020). 11 crossings were snagged at least once, 12 snags in all
(about 1 crossing in 7). A snag lasted 1.5 days at the median, 2.4 on average, 9.2 at the longest. The flag is read every 6
hours, so a snag shorter than that can be missed and lengths are in quarter-day steps.

## Is there a real choice while she is snagged?

The only thing the player can change is motor power. `scripts/qa/snag_choices.py` sails to day 20,
snags her by hand for 1, 2 or 5 days and tries three answers, each followed by 4 days back on the
autopilot. km made towards the finish over the whole stretch:

| Launch day | Snag | Autopilot | 50% while snagged | 10% while snagged |
|---|---|---|---|---|
| 23 Apr 2020 | 1 d | 557 | 544 | 534 |
| | 2 d | 608 | 587 | 558 |
| | 5 d | 694 | 474 | 685 |
| 15 May 2020 | 1 d | 484 | 459 | 487 |
| | 2 d | 527 | 494 | 520 |
| | 5 d | 622 | 598 | 593 |
| 15 Jun 2020 | 1 d | 352 | 312 | 360 |
| | 2 d | 371 | 336 | 342 |
| | 5 d | 590 | 484 | 438 |

More power lost every time (13 to 220 km; the battery's low point was 0% in six cases of nine).
Less power was ahead by 3 and 8 km in two cases and behind by 7 to 152 km in the other seven. So
leaving her on the autopilot was the best answer, or within 8 km of it, in all nine. A card here
would be a question with one right answer, so it is not built.

Limits: only 50% and 10% were tried (the autopilot cruises at 25%), on three launch days, each at
day 20 in mid-ocean. Nothing close to 25%, and no "stop and wait", was measured.

## What was missing, and is built

Played, a snag was a pause and a note ("Fishing line or seaweed got caught on the boat and slows it
down"), and then nothing: the simulator logs no event when it works loose, so the game never said it
had gone and the "Snagged" warning light stayed on to the end of the voyage.

- The simulator's status now says whether she is snagged (`"snagged"`, `sandbox/helm.py`). No voyage
  changes.
- When that goes from yes to no the page puts a note: "The line or seaweed that was caught on her
  has worked loose. It no longer slows her down." (`replay/data.ts` `snagGone`, `SNAG_GONE`), and
  your own boat's snag light goes out when the picture gets there. Looked for after every run of the
  simulator, the skip buttons' too, and a voyage left while snagged still tells it when continued.
  A snag that both came and went inside one skip is not told.
- The first note now ends "It often works loose by itself within a few days." (the measurement
  above; "often" because other boats' configs clear more slowly than our kayak's).

Not changed: the ghost's light, and the light in a recorded or watched voyage, still stay on after
a snag, because those are drawn from the voyage's log, which has no "gone" event.

## Checks

- Unit tests 735 pass (733 before), new `sea3d/tests/snag.test.ts`; `tsc --noEmit` clean;
  `tests/test_sandbox_helm.py` 60 pass with a new test for the status field.
- On the built page in a cloud browser the status carries `snagged: false` at sea. A snag working
  loose was not seen in a browser (it needs a crossing that happens to be snagged); the note's rule
  is covered by the unit test.

## The third idea

"Dull days ahead: bank the battery" is also a power choice against the autopilot. Every power
measurement so far (the push card's "pushing rarely pays", the table above, the sprint's 300 km
table) says the autopilot already sets power well except at the very end of a crossing, so it is
likely to be another question with one right answer. Not measured.
