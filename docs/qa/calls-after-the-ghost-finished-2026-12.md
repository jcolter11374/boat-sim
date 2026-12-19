# Results list: no credit for a gap that closed because the ghost had finished (19 Dec 2026)

## What was wrong

The results card lists each "Your call" with what it was worth: the change in the gap to the ghost
from that call to the next one, or to the end. The gap is km closer to the finish. Once the ghost
has crossed the line she stands at 0 km to go, so the gap shrinks with every km the player sails
and is 0 when the player finishes too.

Seen twice in the December playtest. On 18 Dec (23 Apr 2020, our kayak): the player took "Sprint:
80% power" on day 54.3, 45 km behind; the ghost finished on day 54.4 and the player on day 54.8.
The list said "Day 54.3 · Sprinted for the line · gained 45 km on the ghost" for a boat that came
in 0.4 days after her. Earlier (17 Dec) a call was credited "gained 339 km on the ghost" the same
way.

## What changed

`sea3d/src/helm/story.ts`, `fairLead`: from the ghost's finish on, the list counts the ghost as
sailing on at her own pace over the crossing (the course's length divided by her days). The gap then
stays what it was unless the player really goes faster or slower than she did. Stretches that
end before the ghost finished, and voyages where the ghost did not finish or the player finished
first, are counted as before. The gap is never counted as more than the course's length behind. Only the results list changes; the "vs the ghost" number at sea, the headline
and the three big numbers are untouched.

## Before and after

Worked by hand, not replayed: the 18 Dec case with the ghost's pace taken as 92 km a day reads
"gained 8 km on the ghost" where it read "gained 45 km" (45 km behind at the call; 0.4 days, about
37 km, behind at the end). The page's own pace for that crossing is nearer 97 km a day and its days
are not rounded, so the real line will be within about 10 km of that either way.

## Limits (from the independent review)

The ghost's pace is her average over the whole crossing. Over the last 300 km the autopilot made
anything from about 45 to 112 km a day on the six measured launch days
(`docs/qa/sprint-for-the-line-2026-12.md`), so a line for a call made after her finish can be some
tens of km out. A fairer pace would come from the ghost's last days of track; not done here.

## Checks

Unit tests 733 pass (732 before), new case in `sea3d/tests/story.test.ts`; `tsc --noEmit` clean.
Not replayed in a browser: the change is in a pure function and one call to it.
