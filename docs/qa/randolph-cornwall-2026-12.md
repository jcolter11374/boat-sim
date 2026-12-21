# The Randolph team's Cornwall approach in our model (December 2026)

Asked for on issue #50 (their runs 044, 045 and 045b, and our reply of 14 December).
Everything here is **our model of their boat, not their simulator**.

## What we were asked

Their own runs found boats going aground on the Isles of Scilly in August 2025 weather.
Their boat's onboard land check looked at four points in the 15 km ahead and could step
over a small island. They fixed that (a fine check plus a check along the track) and
recommend "plan B" (pass 40 to 45 km south of Scilly). They asked what our model says.

## What we built (PR #675)

- A fine coastline from 6.55W to 3.95W (Scilly to Start Point; the voyages start 250 km
  out, west of it, on the normal mask): `src/boatsim/runner/detail_coast.py` and
  `data/land/detail_cornwall_v2.npz`, a 0.002 degree (about 200 m) mask made from their
  `docs/data/coast/detail_cornwall_v2.json` plus their watch lines for Bishop Rock, the
  Western Rocks, Seven Stones and Wolf Rock. Our normal mask (Natural Earth 1:10m at
  0.02 degrees, about 2 km) has St Mary's and St Agnes but none of those rocks.
- Tide: hourly tidal streams from Copernicus SMOC for a box 48N to 51N, 9.5W to 4W
  (`oceandata/smoc.py`, kind `tide`), laid over the daily-mean GLORYS current the
  voyages normally use. Streamed as a subset, no bulk download.
- An onboard land check to try: `src/boatsim/autonomy/landwatch.py`. Two kinds:
  "distance" (look 15 km ahead along the track in 0.5 km steps, 1.5 km either side) and
  "time" (look as far as the boat would travel in 24 hours at its present speed over the
  ground, at most 60 km). When land is inside the look-ahead it steers for the clearest
  heading until it has 30 km of open water.
- The study: `src/boatsim/mc/approach.py`, workflow `approach-study.yml`. Each voyage
  starts 250 km out on the line from 42N 48W, with 110 days of weed already on the hull,
  and has 30 days to reach a 5 km circle at the hold point. Starts every 2 days from
  20 July to 31 October, 2021 to 2025: 260 voyages per case, the same weather for each
  case, so cases are compared voyage by voyage (sign test).
- A grounding test that cannot step over a rock (`SweptLand` in `detail_coast.py`). The
  voyage loop asks "is the boat on land?" once every 10 minutes, which is 300 to 600 m of
  travel, and a rock on the fine coast can be one cell (about 200 m) wide. The study now
  tests the line between each two positions every 60 m and records where the boat struck.

**Correction to what we said on #50 on 14 December.** We described the land check of our
own boat's tactician. Our model of the Randolph boats runs with `tactician: false`, so
until this study they had **no onboard land check at all**, only the base's route check
(20 km margin). The "no onboard check" rows below are therefore what all our earlier
Randolph numbers used.

## Results (run 49343796208, 260 voyages per case)

| Case | Reached the hold | Aground | on Scilly | on the Lizard | elsewhere | Lost | Still at sea | Median days |
|---|---|---|---|---|---|---|---|---|
| Plan B, 2 km coast, no tide, no check | 83.1% (78.0 to 87.1) | 16 | 2 | 1 | 13 | 18 | 10 | 9.4 |
| Plan B, fine coast, no tide, no check | 83.1% (78.0 to 87.1) | 17 | 2 | 1 | 14 | 17 | 10 | 9.4 |
| Plan B, fine coast, tide, no check | 83.5% (78.5 to 87.5) | 15 | 4 | 1 | 10 | 17 | 11 | 9.5 |
| Plan B, fine coast, tide, 15 km check | 83.1% (78.0 to 87.1) | 15 | 4 | 0 | 11 | 17 | 12 | 9.5 |
| Plan B, fine coast, tide, 24 hour check | 81.2% (76.0 to 85.4) | 14 | 3 | 0 | 11 | 18 | 17 | 9.5 |
| Old plan (20 km south of Scilly), no check | 78.8% (73.5 to 83.4) | 25 | 8 | 5 | 12 | 19 | 11 | 8.8 |
| Old plan, 24 hour check | 61.5% (55.5 to 67.2) | 34 | 3 | 6 | 25 | 29 | 37 | 12.8 |
| B60 (60 km south), no check | 81.9% (76.8 to 86.1) | 17 | 4 | 3 | 10 | 19 | 11 | 9.8 |
| B60, 24 hour check | 78.8% (73.5 to 83.4) | 19 | 2 | 1 | 16 | 19 | 17 | 9.8 |
| B90 (90 km south), no check | 78.1% (72.7 to 82.7) | 19 | 2 | 2 | 15 | 18 | 20 | 11.1 |
| B90, 15 km check | 78.1% (72.7 to 82.7) | 18 | 1 | 2 | 15 | 19 | 20 | 11.1 |
| B90, 24 hour check | 74.2% (68.6 to 79.2) | 18 | 1 | 1 | 16 | 21 | 28 | 11.7 |

"Lost" is any other loss, nearly all of them our model's "taken or snagged by fishing gear
near land". Ranges are 95%.

**First run and rerun.** The first run (49334571458) did not have the step-by-step sweep
and read the place of a grounding from the last hourly log row. An independent review
caught both. The rerun above differs in two rows only: plan B with tide went from 14
aground to 15, and B60 from 16 to 17. So stepping over a rock was possible but rare.

## What it says

1. **Plan B is better than the old plan.** Groundings fall from 25 to 15 in 260 (16 voyages
   aground only on the old plan against 6 only on plan B, p = 0.05). Scilly groundings fall
   from 8 to 4 and Lizard groundings from 5 to 1. This agrees with their run 045.
2. **B90 is no better than plan B, and slower.** 19 aground against 15, and 20 still at sea
   after 30 days against 11 (median 11.1 days against 9.5). This agrees with their advice to
   drop B90. B60 is level with plan B.
3. **The fine coast and the tide change little on plan B in our model.** 16, 17 and 15
   aground. The four Scilly groundings with tide are real small-rock cases the 2 km mask
   half missed, but the total does not move.
4. **Most groundings are not on Scilly.** Of plan B's 15, four are on Scilly, one on the
   Seven Stones and one on the Lizard. The rest are boats that miss or drift past the hold
   and end up on Land's End and Mount's Bay (2), Brittany (2) or further off (5: the north
   coast of Cornwall and Devon, and one up the Channel as far as 1.2E). A weeded boat that cannot hold station in a blow is the larger risk in
   our model, not the last rocks before the hold.
5. **Our onboard check did not help, and the 24 hour kind hurt.** 14 to 15 aground with or
   without it on plan B (15 without, 15 with the 15 km kind, 14 with the 24 hour kind). On the old plan the 24 hour check made things much worse (61.5%
   reaching the hold against 78.8%): it turned away 8 times per voyage on average, boats ran
   out of time, and "steer for the clearest water" took several north into the Bristol
   Channel (7 of its 34 groundings are on Wales or Ireland). The look-ahead is also not cut
   short at the next waypoint, so a hold point near land keeps setting it off. This is a fault in our escape rule, not evidence about their fixed check, which
   we did not copy. `LandWatch` stays in the code as an opt-in experiment, off by default.
   **Fixed in PR #679 (21 December):** the look-ahead now stops at the waypoint and the
   escape rule goes round land or steers across the drift. There is no sign left that the
   check costs arrivals, and on the old plan groundings fall from 25 to 16 in 260 (24 hour
   kind: 80.8% reach the hold, was 61.5%). On the other plans the change is too small to
   tell from chance. Numbers and method: `docs/qa/landwatch-escape-2026-12.md`.

## The whole crossing: Rev E1 on the three plans (run 49331875270)

The approach study above starts 250 km out. This is the full voyage in the sensitivity
study (`randolph_cornwall_old`, `randolph_cornwall_b`, `randolph_cornwall_b90` in
`mc/sensitivity.py`): Rev E1 (`configs/randolph_rev_e1.yaml`) dropped at 34.95N 75.35W off
Hatteras, their waypoints 35.0N 74.9W and 42.0N 48.0W, then each plan's approach, finishing
inside a 5 km circle at the hold. One launch a day from 1 April to 30 June, 2021 to 2025:
455 voyages per plan, the same weather for each, up to 187 days and no later than
30 November. Our normal 2 km coast, no tide, no onboard land check.

| Plan | Reached the hold | Odds (95% range) | Aground | Lost near land (fishing gear) | Still at sea | Median days |
|---|---|---|---|---|---|---|
| Old plan (20 km south of Scilly, hold 12 km off the Lizard) | 179 of 455 | 39% (35 to 44) | 56 | 47 | 121 | 106 |
| Plan B (40 to 45 km south, hold 30 km off) | 179 of 455 | 39% (35 to 44) | 50 | 49 | 129 | 107 |
| B90 (90 km south, hold 30 km off) | 173 of 455 | 38% (34 to 43) | 61 | 43 | 121 | 111 |

For scale, the same boat on our own route to the finish west of Lisbon: 160 of 455 (35%).

Over the whole crossing the three plans cannot be told apart in our model: the odds are
39%, 39% and 38%. Plan B has the fewest groundings (50 against 56 and 61) and B90 the most
and the slowest passage, which points the same way as the approach study, but the
differences are inside the noise at this sample size. Most of what stops a voyage happens
before the approach: about 120 to 130 of 455 are still at sea when time runs out, and the
open-ocean losses are the same whichever approach is chosen.

## Limits

- Our weeded Rev F is slower than theirs: in a steady 10 m/s headwind with 110 days of weed
  it makes about 0.19 m/s through the water where their figures say 0.3 to 0.45 m/s. That
  makes drifting past the hold more likely in ours.
- Grounding in our model is "the boat's position is on a land cell"; no surf, no depth.
- Five years, late July to October only. The months with groundings are mostly October.

## How to run it again

Actions, "Cornwall approach study", or `python -m boatsim.mc.approach run 2025 --out runs/approach`
then `report runs/approach/approach_*.csv`. Tests: `tests/test_cornwall_approach.py`.
