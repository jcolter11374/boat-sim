# The onboard land check: look-ahead and escape rule fixed (December 2026)

PR #679. Follows finding 5 of `docs/qa/randolph-cornwall-2026-12.md`. Everything here is
**our model of the Randolph team's boat, not their simulator**.

## What was wrong

`LandWatch` (`src/boatsim/autonomy/landwatch.py`) is an opt-in land check that wraps any
autopilot and takes the helm when land threatens. The Cornwall approach study found it did
not cut groundings, and that its "24 hour" kind made things worse: on the plan with the
hold point 12 km off the Lizard, 61.5% of boats reached the hold against 78.8% with no
check at all, and 34 ran aground against 25. Three faults:

1. **The look-ahead went past the waypoint.** It looked 15 km (or a day's travel, up to
   60 km) along the heading and the track, even when the waypoint was nearer than that. A
   hold point 12 km off a headland set it off on every approach: 8 turn-aways a voyage.
2. **The 24 hour look read the tide as a drift.** It took the boat's course over the last
   two hours and asked where that leads in 24 hours. Every time the tide turned toward the
   coast, that looked like 40 km a day at land.
3. **The escape rule ran from the land.** It steered for "the clearest water, then straight
   away from the nearest land" and held that for six hours. Straight away from the land is
   often straight upwind (the slowest way a sailing boat can go) or away from the waypoint.
   Seven of that case's 34 groundings were boats it had sent north into the Bristol Channel.

## What changed

**Where it looks**
- The wanted heading is looked along only as far as the active waypoint, when it leads that
  way (within 60 degrees of the waypoint's bearing).
- A track is cut at the waypoint too, when it leads there (passes within 5 km) and the boat
  is steering along it (within 60 degrees). A track that is the wind's or tide's doing is
  looked along in full: a drift does not stop at a waypoint.
- The 24 hour look reads the course made good over one whole tide (12.4 hours), so the
  flood and the ebb cancel. It waits until it has that many hours of fixes. Both kinds keep
  the 15 km looks along the heading and the last two hours' track.

**What it does**
- *Steered at land* (the wanted heading meets land): go round. It takes the clear heading
  the boat can sail (not within the boat's closest angle to the wind) nearest the bearing
  of the waypoint, and keeps to that side unless it closes.
- *Carried at land* (only a track meets land): steer across the drift, 120 degrees from the
  track, toward the side where the track needs the least swing to clear (judged over
  60 km), with a 30 degree preference for the waypoint's side. A slow boat cannot stop a
  fast drift; its own speed across the drift moves where it ends up along the coast.
- While it is already going round land, its own track (within 45 degrees of where the bow
  has pointed) counts as steering, not as a drift. A track lags a turn by an hour or two.
- Those two rules can want opposite headings where land and drift both threaten. So after
  its first big turn (over 45 degrees) it waits at least two hours before the next, while
  the present heading is clear.
- It holds two hours after every line is clear (was six), keeps a heading it has picked
  while that is within 45 degrees of what it would pick now, carries on through a lost GPS
  fix, and tells the waypoint follower not to learn a crab angle (the angle it points
  upstream to hold a line) from the course it makes good while escaping.

The check stays off by default. Nothing in the game or the odds uses it, so no recorded
voyage changes.

## How it was measured

The Cornwall approach study (`python -m boatsim.mc.approach`, workflow "Cornwall approach
study"), exactly as in `randolph-cornwall-2026-12.md`: Rev F with 110 days of weed, started
250 km out, 30 days to reach a 5 km circle at the hold, a start every 2 days from 20 July to
31 October of 2021 to 2025. That is 260 voyages a case, every case on the same start days
and random draws, so cases are compared voyage by voyage (sign test). Fine coast and tide
in every row below.

- Before: run 49343796208 (14 December, the check as first written).
- After: run 50903157708 (21 December, commit 583f571, the code in this PR).
- The six "no check" cases end the same way in both runs, voyage for voyage, so nothing
  else moved.

## Results

Every row is 260 voyages. "Lost" is any other loss, about nine in ten of them fishing
gear near land.

| Plan | Check | Reached the hold, before | after | Aground, before | after | Lost, after | Still at sea, after | Turn-aways a voyage, before | after |
|---|---|---|---|---|---|---|---|---|---|
| Old plan (hold 12 km off the Lizard) | none | 205 (78.8%) | 205 (78.8%) | 25 | 25 | 19 | 11 | | |
| Old plan | 15 km | not run | 212 (81.5%) | not run | 16 | 20 | 12 | | 0.9 |
| Old plan | 24 hour | 160 (61.5%) | 210 (80.8%) | 34 | 16 | 20 | 14 | 8.0 | 1.7 |
| Plan B (hold 30 km off) | none | 217 (83.5%) | 217 (83.5%) | 15 | 15 | 17 | 11 | | |
| Plan B | 15 km | 216 (83.1%) | 217 (83.5%) | 15 | 14 | 17 | 12 | 0.3 | 0.6 |
| Plan B | 24 hour | 211 (81.2%) | 218 (83.8%) | 14 | 12 | 18 | 12 | 1.5 | 0.4 |
| B60 | none | 213 (81.9%) | 213 (81.9%) | 17 | 17 | 19 | 11 | | |
| B60 | 24 hour | 205 (78.8%) | 214 (82.3%) | 19 | 15 | 19 | 12 | 1.0 | 0.4 |
| B90 | none | 203 (78.1%) | 203 (78.1%) | 19 | 19 | 18 | 20 | | |
| B90 | 15 km | 203 (78.1%) | 204 (78.5%) | 18 | 15 | 19 | 22 | 0.3 | 0.5 |
| B90 | 24 hour | 193 (74.2%) | 203 (78.1%) | 18 | 16 | 19 | 22 | 1.2 | 0.8 |

The check against no check, voyage by voyage, after the fix:

| Plan | Check | Aground: saved | newly aground | p | Reached the hold: gained | given up | p |
|---|---|---|---|---|---|---|---|
| Old plan | 15 km | 9 | 0 | 0.004 | 7 | 0 | 0.02 |
| Old plan | 24 hour | 11 | 2 | 0.02 | 7 | 2 | 0.18 |
| Plan B | 15 km | 3 | 2 | 1.00 | 1 | 1 | 1.00 |
| Plan B | 24 hour | 5 | 2 | 0.45 | 3 | 2 | 1.00 |
| B60 | 24 hour | 2 | 0 | 0.50 | 2 | 1 | 1.00 |
| B90 | 15 km | 4 | 0 | 0.12 | 1 | 0 | 1.00 |
| B90 | 24 hour | 4 | 1 | 0.38 | 1 | 1 | 1.00 |

**How far to trust the p-values.** Not as far as they look. The table holds 14 of them,
so one low value could turn up by luck. Starts are 2 days apart, so neighbouring voyages sail
through the same gales and are not independent. And the rule was revised after looking at
these same voyages. Treat them as a guide, not a proof.

## What it says

1. **The fault is fixed.** On the old plan with the 24 hour check, 53 more voyages reach
   the hold than before and 3 fewer do (160 to 210). There is no sign left that the check
   costs arrivals on any plan. With the 24 hour kind it was 2 to 17 points below "no check".
2. **It probably helps where the route runs close to land.** On the old plan groundings
   fall from 25 to 16 in 260 with either kind of check.
3. **On the other plans we can't tell.** Groundings fall by 1 to 4, which could be chance.
4. **It is not shown to replace sea room, nor the other way round.** Plan B with no check
   (15 aground) and the old plan with the 24 hour check (16) cannot be told apart: 8
   voyages ground only on the first and 9 only on the second.
5. **Fewer groundings is not the same as more arrivals.** Some boats it keeps off the rocks
   are lost another way or are still at sea after 30 days. On B90 with the 24 hour check, 3
   fewer ground and none more arrive.
6. **The 15 km and 24 hour kinds cannot be told apart** where both were run (not on B60).

## What each guess is worth

Trial cases change one setting of the 24 hour check (`CHECKS` and `TRIAL_CASES` in
`mc/approach.py`; run them with `--cases`). Groundings in 260, run 50903157708:

| Setting | Old plan | Plan B |
|---|---|---|
| As it comes | 16 | 12 |
| 90 degrees across the drift, not 120 | 14 | 11 |
| Held 6 hours, not 2 | 13 | 11 |
| Long look on the last 2 hours' track, not a whole tide | 19 (5.2 turn-aways a voyage against 1.7) | 12 (1.4 against 0.4) |
| Its own track never counted as steering | 14 | 12 |
| No least time between big turns | 16 | 11 |
| Every line cut at the waypoint | 16 | 12 |

None differs from "as it comes" by more than chance (p 0.38 or more), so the study cannot
choose between them, and we have not tuned to it. The whole tide is kept because it cuts
the turn-aways by two thirds.

## Four versions

| Version | Old plan, 24 hour: aground | reached | Plan B, 24 hour: aground | reached |
|---|---|---|---|---|
| First (172ec43, run 50157235626) | 12 | 215 | 11 | 220 |
| After the first review (505fced, run 50166659939) | 18 | 210 | 11 | 219 |
| Third (28d08f0, run 50175419096) | 17 | 211 | 11 | 219 |
| This PR (583f571, run 50903157708) | 16 | 210 | 12 | 218 |

**The first version scored best on the old plan.** Against it, this one grounds 4 more
boats and saves none (p 0.12), and the third grounded 5 more and saved none (p 0.06). That
may be chance, but it may be a real cost of the later rules. We kept the later version
because the first one has faults that made-up tests show plainly: with the real waypoint
follower inside it and an island in the way, it flipped between going north about and south
about and stopped 3 km short for good, and cutting a drift track at the waypoint lost up to
12 hours of warning.

Two independent reviews were done. The second, on the third version, found that the boat
could swing back and forth between two headings, that the look was cut at a waypoint behind
the boat, and that several conclusions in this note went further than the numbers. An
earlier trial row, "the waypoint follower left to learn a crab angle", was dropped: Rev F
has no motor running, so the follower never learns one and the row tested nothing.

What the two-hour limit does, on 1,057 random made-up coasts (`tools/landwatch_random_coasts.py`,
a point-mass boat, 24 hour check; a "big swing" here is over 60 degrees):

| | Limit off | Limit on |
|---|---|---|
| Runs with more than 20 big swings | 48 | 12 |
| Aground | 14 | 16 (6 new, 4 saved) |
| Arrived | 723 | 714 (17 lost, 8 gained) |

So it cuts the swinging by three quarters. It is not shown to help or hurt otherwise.

## Limits

- All the limits of the approach study apply (`randolph-cornwall-2026-12.md`): our weeded
  Rev F is slower than theirs, grounding is "the position is on a land cell", five years,
  late July to October.
- **It can still swing between two headings** where land and a drift both threaten. The
  two-hour limit makes that rarer; it does not rule it out.
- The look is cut at the last waypoint on the reckoning that the boat stops there. In the
  study it does (the voyage ends inside 5 km of the hold). A boat left holding station at
  a point close to land for days would want the check to keep looking past it.
- If the GPS fails during an escape, it keeps the same heading until a fix returns. The
  simulator never fails the GPS, so the study says nothing about that.
- Every number in the check is still a guess.
- This is our escape rule. It is not a copy of the Randolph team's fixed check and says
  nothing about theirs.

## How to run it again

Actions, "Cornwall approach study" (leave "cases" empty for the standard cases, or list case
names to add trial cases), or `python -m boatsim.mc.approach run 2025 --out runs/approach`
then `report runs/approach/approach_*.csv`. To follow one voyage, `trace 2025-10-30 --cases
old_none old_time`: it prints each time the check took the helm, why, and the heading.
Tests: `tests/test_landwatch.py` (made-up coasts) and `tests/test_cornwall_approach.py`.
