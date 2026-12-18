# Choices worth making, and quiet stretches that pass (18 Dec 2026)

Follows `new-player-playtest-2026-12.md`, problems 2 and 3: the choices gave no reason to choose,
and a crossing had long stretches with nothing to do. John, 18 Dec: "why is everything stopped here?"

## What was wrong, measured on main (b8831fd), default launch day (23 Apr 2020)

- **"Slow down and ride it out" bought nothing.** In the simulator a knockdown comes from the sea the
  boat is in (`vessel/hazards.py`, `knockdown_rate_per_hour`: wave height, wave period, wind), not from
  her speed. The card showed the same worst waves for both options (4.6 m and 4.6 m) and a loss of 50 to
  275 km for slowing. A cautious player who took it finished 5.1 days behind the ghost.
- **Each option was scored against the ghost's weather somewhere else.** "Stay on the autopilot (same as
  the ghost)" read "about 330 km lost to the ghost"; the results then listed "Stayed on the autopilot ·
  lost 193 km to the ghost".
- **A real decision sat in the margin.** "The forecast says steering 070° would gain about 110 km ...
  To try it, change her heading in Orders" came as a small note.
- **Twenty days with no card** (day 22.6 to 42.8), 80 seconds of watching at the usual speed.

## What changed

1. **The simulator's forecast counts knockdowns** (`sandbox/helm.py`, `_sail_copy`): each option's line
   now carries `knockdowns`, the hazard model's own rate summed along the line every 3 hours. It is an
   expectation for the card. No dice are rolled and no voyage changes.
2. **Storm card** (`helm/stormCall.ts`, `stormKeep`): each option shows "about 6 knockdowns expected".
   It now tries both ways round (south-east and north of the line to the finish) and offers only the
   safer one, and only if it is 0.75 m calmer or saves a whole knockdown and three in ten of them.
   "Slow down" is offered only if it saves knockdowns the same way, or if holding course would take the
   battery under 20% and slowing keeps 10% more. With nothing left to weigh it is a note, as before.
3. **Forecast line** (`helm/stakes.ts`): the option that changes nothing says how far she gets
   ("about 365 km towards the finish"); each other option says "about 175 km further than option 2".
4. **Results** (`callLines` in `helm/story.ts`): a call that was the ghost's own choice, made when the
   boats were already 20 km or more apart, reads "lost 193 km anyway, on the weather where she was".
5. **The big free line is a card** (`routeBigCard` in `helm/routeCall.ts`): "Take the gamble: steer
   070°" or stay, with the same measured odds (paid 7 times in 8). The hand-back card from PR 680 asks
   later if the autopilot looks better again.
6. **Quiet stretches run faster** (`quietStepUp` in `helm/timebar.ts`): after 3 voyage days with no
   card, stop or note of her own, the clock steps from six hours a second to a day a second, says so
   once, and goes back at the next card, stop or note. Never over a speed the player picked.
7. **Breakdown stops say what they mean** (`replay/data.ts`): the backup box ("She needs one of her
   two computer boxes to steer and call home") and water in the hull ("It makes a computer box
   likelier to fail"). The words do not say which box is still working, because the stop does not know.

## Before and after, the same two players

| Cautious (last option every time, never steers) | Before | After |
|---|---|---|
| Result | finished 5.1 days behind the ghost | finished level, 54.4 days |
| Cards | 6: one with nothing to gain, and four "stay on the autopilot" listed in the results as losing 48 to 193 km | 3, each with a stated gain and price; the results list all three as "same as the ghost" |
| A quiet stretch of 20 days, by the rule | 80 s at six hours a second | 29 s: 12 s, then a day a second |
| Seen in the replay | | stepped up at days 8.2, 13.1, 24.9, 35.0 and 43.4; back to six hours a second at each knockdown, stop and card |

| Bold (first option every time) | After |
|---|---|
| Day 5.1 | gamble card: steer 101°, "about 185 km further than option 2"; 154 km ahead four days on |
| Day 6.1 | storm card: hold course (about 6 knockdowns expected, 500 km) or turn north 020° (about 4, 365 km less far) |
| Day 11.1 | hand-back card (PR 680) |
| End | lost on day 41.8: see "Still wrong" |

The whole crossing's real time at the game's own speed was not measured (the replay script stalled once on a stop).

Unit tests: 709 pass (`stormCall`, `stakes`, `routeCall`, `timebar`, `story`). Python: `tests/test_sandbox_outlook.py`
(4 pass, one new). Pictures: `docs/qa/screens/new-player-playtest-2026-12/storm-card-with-knockdowns.png`, `gamble-card.png`.

## Independent review (18 Dec 2026) and what it changed

A second reader went through the change before merging. Nothing serious; these were fixed:

- The mouse wheel on the time bar started from the stepped-up speed during a quiet stretch, so one
  notch jumped past what the player meant. The wheel now starts from the usual speed.
- The breakdown words could say something untrue ("if that fails too") when the main box had already
  failed. Reworded as above.
- "Take the gamble" turned down was asked again at the next check. It now waits 8 voyage days
  (`GAMBLE_AGAIN_H = 192`).
- On a guided first crossing the clock could step up before the first "Your call" card, hurrying a
  newcomer past the tips. No step-up until that first card has been seen.
- A turn-away that is calmer but expects more knockdowns is no longer offered, only the safer of two
  turn-aways is kept, and with no forecast only one is shown. A heading of 360 is written 000.
- `sea3d/tools/qa/reload-while-slowed.mjs` looks for the "Slow down" option, which the default launch
  day may no longer offer, so it can exit 2 there. It is not run by CI; a note in its header says so.

Left as it is: storm, Stream and hand-back notes do not end a quiet stretch by themselves (the card
that comes with each one does).

After the fixes: `tsc --noEmit` clean, unit tests 709 pass, 0 fail. The browser replays above were
made before these fixes and were not repeated.

## Still wrong (not in this change)

- **A push takes her off the autopilot's route for good.** "Push: 50% power" from the autopilot sets
  "To the finish", a straight line, and she stays on it. The bold player's line passed the Azores and
  she was "caught in fishing gear near the coast" on day 41.8 with no warning. Nothing on the push card
  says the route changes.
- **A cautious crossing still has only 3 decisions in 54 days.** They are now honest ones, and the
  quiet passes quickly, but more things to do needs new kinds of decision, which is a design choice
  for John (for example the Azores pass on a first crossing, built in #669 and held back).
- After "turn away" on the storm card she stays on that heading until handed back (slowing down goes
  back by itself).
- The "Calm" launch day label, "Crossed the race's finish line" far from the target, the black night finish.
