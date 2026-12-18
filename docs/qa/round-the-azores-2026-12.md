# A warning before the fishing waters round the Azores, and a way round (18 Dec 2026)

## What was wrong

The simulator risks a boat being taken or snagged by fishing boats on any day she is within 150 km
of land (`vessel/hazards.py`, `capture_near_land_km`; 1 day in 100 on the kayak's planning numbers).
The game's only word about land is the "Land is getting close" stop at 50 km. So a boat could sail
100 km of fishing waters and be lost without the game having said anything.

The "bold" new player of the December playtest (first option on every card, default launch day
23 Apr 2020, our kayak) was lost this way in three replays running, each time "caught in fishing gear
near the coast" on day 41.8, in the middle of the Azores:

1. PR 681's build: a push from the autopilot pointed her straight at the finish, through the islands
   (fixed in PR 682).
2. PR 682's build: she had taken the gamble card on day 5 and steered 101 degrees for two weeks, so
   she was south of the planned route; from there the autopilot's own line to its next mark passed
   about 70 km from Corvo.
3. With the warning card below but not the filter: she went round to the north, and then on day 38.8
   the navigator offered "Take the gamble: steer 118 degrees", from north of the islands straight
   down into them.

## What changed

- **A new "Your call" card** (`sea3d/src/helm/islands.ts`, kind `islands`). When her line (to the
  finish, or along a heading of her own) runs within 180 km of an island less than 500 km ahead, the
  navigator says how close it passes, to which island, and what fishing gear does to a boat with
  nobody aboard, and offers "Go round the islands". Turned down, it may ask again after 4 days. Not
  asked when she is going by the Azores on purpose (the "azores" order), nor once she is among them.
- **A new simulator order, "clear"** (`src/boatsim/sandbox/helm.py`, `autonomy/helm.py`). Like
  "azores" it hands her to the autopilot with a planned route: the corners, still ahead of her, of a
  box round the island group (35.2 to 41.5 N, 33.2 to 23.1 W), on whichever side is shorter, then the
  same finish. Measured on the land mask, the box's edges are 167 km or more from any land. The
  finish rule is untouched. The forecast on the card sails this route (`preview("clear")`). After a
  spell steering herself the route is worked out again from where she is. The ghost's voyage does
  not change, and no voyage changes unless the order is given.
- **The navigator no longer offers a heading into those waters** (`intoFishing`): the first chase,
  the route card and the gamble card all leave out a best heading that comes within 180 km of an
  island in its next 500 km.

## Measured

One replay of the same bold player with all of this (and PRs 681 and 682): the card came on day 29.6
("passes about 70 km from Corvo ... about 450 km ahead"), the forecast put going round 25 km behind
staying after 4 days, she passed 300 km north of Faial on day 39.6, no gamble was offered there, and
she finished after 57.9 days, 3.5 days behind the ghost (54.4). Before: lost on day 41.8, three
times. This is one launch day and one run of the dice; the fishing risk is a chance, so staying
could also have got through.

Picture: `docs/qa/screens/new-player-playtest-2026-12/islands-card.png`.

Tests: `sea3d/tests/islands.test.ts` (7), one more in `story.test.ts`; 718 unit tests pass, 0 fail;
`tsc --noEmit` clean. Python: `tests/test_sandbox_helm.py` has two new tests (the marks, and the
order with its preview and a save loaded again); that file and `test_sandbox_outlook.py`: 63 pass.

## Independent review (18 Dec 2026) and what it changed

Nothing blocking; saving, loading and the forecast copy were checked and are sound. Fixed after it:

- "clear" given after "azores", from a place where her way to the finish was already open, left the
  route by the islands in place while the game said she was going round. Now the route becomes
  straight for the finish. The same when she hands back after steering herself and the corners are
  no longer needed. New test in `tests/test_sandbox_helm.py`.
- After a push (the order "The route") the status no longer said she was going round, so the card
  could ask again with the wrong words. The status now says so on "The route" too, for the route by
  the islands as well.
- A straight line on the globe along the box's south edge bows about 12 km into it, so the box was
  widened from 35.4 to 41.3 N to 35.2 to 41.5 N.

Left: a card turned down is asked again straight after a reload of the page. The replay above was
made before these fixes and with the narrower box; it was not repeated.

## Not done, and known limits

- The islands on the page are ten points, not coastlines, hence 180 km and not 150.
- Only the Azores. The same silence holds near any coast (Bermuda, the Canaries, Madeira, Portugal's
  own shore); the finish is 330 km off Portugal, so a normal crossing meets none of them.
- The base station's own corrections to the route are not held to the box; it keeps 20 km from land
  (`basestation/replan.py`). Not seen to matter in the replay.
- The line used for the warning is straight to the finish, not the autopilot's next mark, so it can
  ask a little early or late for a boat on a route with marks.
- Seen in the results list of that replay and not looked into: "Day 52.7 · Pushed to 50% power ·
  gained 339 km on the ghost", which counts the ghost standing still after it had finished.
