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
- The wanted heading is looked along only as far as the active waypoint.
- A track is cut at the waypoint too, when it leads there (passes within 5 km) and the boat
  is steering along it (within 60 degrees). A track that is the wind's or tide's doing is
  looked along in full: a drift does not stop at a waypoint.
- The 24 hour look reads the course made good over one whole tide (12.4 hours), so the
  flood and the ebb cancel. It waits until it has that many hours of fixes. Both kinds keep
  the 15 km looks along the heading and the last two hours' track.

**What it does**
- *Steered at land* (the wanted heading meets land): go round. It takes the clear heading
  the boat can sail (not within the boat's closest angle to the wind) nearest the bearing
  of the waypoint, and keeps to that side until it hands the helm back.
- *Carried at land* (only a track meets land): steer across the drift, 120 degrees from the
  track, toward the side where the track needs the least swing to clear (judged over
  60 km), with a 30 degree preference for the waypoint's side. A slow boat cannot stop a
  fast drift; its own speed across the drift moves where it ends up along the coast.
- While it is already going round land, its own track (within 45 degrees of where the bow
  has pointed) counts as steering, not as a drift. A track lags a turn by an hour or two.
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
- After: run 50175419096 (17 December, commit 28d08f0, the code in this PR).
- The six "no check" rows are identical in the two runs, voyage for voyage, so nothing else
  moved.

## Results

| Plan | Check | Reached the hold, before | after | Aground, before | after | Turn-aways a voyage, before | after |
|---|---|---|---|---|---|---|---|
| Old plan (hold 12 km off the Lizard) | none | 78.8% | 78.8% | 25 | 25 | | |
| Old plan | 15 km | not run | 81.5% | not run | 17 | | 1.0 |
| Old plan | 24 hour | 61.5% | 81.2% | 34 | 17 | 8.0 | 1.6 |
| Plan B (hold 30 km off) | none | 83.5% | 83.5% | 15 | 15 | | |
| Plan B | 15 km | 83.1% | 83.8% | 15 | 12 | 0.3 | 0.5 |
| Plan B | 24 hour | 81.2% | 84.2% | 14 | 11 | 1.5 | 0.4 |
| B60 | none | 81.9% | 81.9% | 17 | 17 | | |
| B60 | 24 hour | 78.8% | 81.9% | 19 | 16 | 1.0 | 0.4 |
| B90 | none | 78.1% | 78.1% | 19 | 19 | | |
| B90 | 15 km | 78.1% | 78.5% | 18 | 15 | 0.3 | 0.6 |
| B90 | 24 hour | 74.2% | 78.1% | 18 | 15 | 1.2 | 0.9 |

The check against no check, voyage by voyage, after the fix:

| Plan | Check | Saved from grounding | Newly aground | p |
|---|---|---|---|---|
| Old plan | 15 km | 8 | 0 | 0.01 |
| Old plan | 24 hour | 10 | 2 | 0.04 |
| Plan B | 15 km | 4 | 1 | 0.38 |
| Plan B | 24 hour | 5 | 1 | 0.22 |
| B60 | 24 hour | 2 | 1 | 1.00 |
| B90 | 15 km | 4 | 0 | 0.12 |
| B90 | 24 hour | 4 | 0 | 0.12 |

## What it says

1. **The check no longer does harm.** On every plan the share reaching the hold is level
   with or above "no check" (it was 3 to 17 points below with the 24 hour kind).
2. **It now helps where the route runs close to land.** On the old plan groundings fall
   from 25 to 17 in 260, and that is unlikely to be chance (p 0.01 and 0.04). On plan B,
   B60 and B90 they fall by 1 to 4, which points the same way but is inside the noise.
3. **Plan B with no check (15 aground) still beats the old plan with the check (17).** The
   check does not replace a route with more sea room.
4. **The 15 km kind does as well as the 24 hour kind.** With the fix the two are level on
   every plan. The simpler one is enough in our model.
5. **It does not solve the larger problem.** Most of the boats still lost are the weeded
   boats that cannot hold their ground in an autumn gale and are carried past the hold.
   A check can steer across the drift; it cannot make a boat that does 0.2 m/s into the
   wind beat a 0.5 m/s drift.

## What each guess is worth

Trial cases change one setting of the 24 hour check (`CHECKS` and `TRIAL_CASES` in
`mc/approach.py`; run them with `--cases`). Groundings in 260, run 50175419096:

| Setting | Old plan | Plan B |
|---|---|---|
| As it comes | 17 | 11 |
| 90 degrees across the drift, not 120 | 14 | 11 |
| Held 6 hours, not 2 | 13 | 10 |
| Long look on the last 2 hours' track, not a whole tide | 19 (5.1 turn-aways a voyage against 1.6) | 12 (1.4 against 0.4) |
| Its own track never counted as steering | 17 | 11 |
| The waypoint follower left to learn a crab angle | 17 | 11 |
| Every track cut at the waypoint | 17 | 11 |

None of these differs from "as it comes" by more than chance (p 0.22 or more). The whole
tide is kept because it cuts the turn-aways by two thirds at no cost in groundings. The
last three rules made no difference to any voyage's ending here; they are kept for the
reasons below.

## Three versions, and how much is noise

The study was run on three versions of the fix:

| Version | Old plan, 24 hour: aground | reached | Plan B, 24 hour: aground | reached |
|---|---|---|---|---|
| First (commit 172ec43, run 50157235626) | 12 | 82.7% | 11 | 84.6% |
| After the review fixes (505fced, run 50166659939) | 18 | 80.8% | 11 | 84.2% |
| As merged (28d08f0, run 50175419096) | 17 | 81.2% | 11 | 84.2% |

The first version scored best on the old plan, but it had faults the study does not show
and made-up tests do. With the real waypoint follower inside it and an island in the way,
it flipped between going north about and south about and stopped 3 km short of the island
for good; and the follower, left to learn a crab angle from the escape, swung its wanted
heading by up to 95 degrees (`tests/test_landwatch.py`,
`test_it_goes_round_an_island_on_one_side_and_gets_there`). The independent review found
the crab wind-up and that cutting a drift track at the waypoint lost up to 12 hours of
warning. Voyage by voyage the versions differ on single boats in marginal weather, some
saved and some lost each way. Read 12, 18 and 17 as the same result: the check takes the
old plan's groundings from 25 to somewhere in the teens. We did not pick the version by its
score.

## Limits

- All the limits of the approach study apply (`randolph-cornwall-2026-12.md`): our weeded
  Rev F is slower than theirs, grounding is "the position is on a land cell", five years,
  late July to October.
- The look is cut at the last waypoint on the reckoning that the boat stops there. In the
  study it does (the voyage ends inside 5 km of the hold). A boat left holding station at
  a point close to land for days would want the check to keep looking past it.
- Every number in the check is still a guess; the trial rows show how little the study can
  tell them apart.
- This is our escape rule. It is not a copy of the Randolph team's fixed check and says
  nothing about theirs.

## How to run it again

Actions, "Cornwall approach study" (leave "cases" empty for the standard 13 cases, or list
case names to add trial cases), or `python -m boatsim.mc.approach run 2025 --out runs/approach`
then `report runs/approach/approach_*.csv`. To follow one voyage, `trace 2025-10-30 --cases
old_none old_time`: it prints each time the check took the helm, why, and the heading.
Tests: `tests/test_landwatch.py` (made-up coasts, one rule each) and
`tests/test_cornwall_approach.py`.
