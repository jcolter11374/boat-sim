# Design review, and the simple sailing view (25 Dec 2026)

John, 25 Dec 2026: "It feels a bit of a mess", "the game seems confusing and hard". He asked for a
step back: what should we do, from a design point of view?

The board with today's screens beside the proposed ones:
https://claude.ai/artifact/9BvSDRYDbVFxqi4Tu1ER5L

## What was looked at

Every page of main at 3ebaae5, played in a headless browser at 1280 x 720 with nothing saved, then
as a returning player: the title, the goal card, the sea with its tips, a decision, the orders, the
forecast, the big chart, the keys, the Set sail card with its options open, the Boatyard, the
Leaderboard, Race two designs and the Voyage replay.

## What is wrong

1. **Several games at once.** The title says "Build a small robot boat and sail it across the
   Atlantic". There are also a yacht steered by hand (Practice), a race between two designs, a
   voyage replay, weather challenges, steering by satellite and a leaderboard of designs. Each has
   its own screen and rules.
2. **The sailing screen shows everything at the same loudness.** At sea, before anything is opened:
   an eight-cell strip (day and date, seven time buttons, order, heading in degrees, speed in knots,
   battery, wind and waves, nine equipment icons, the lead), a help button, a chart panel with four
   icon buttons, two edge tabs, a tip and the notes. Orders and the big chart open over each other.
   Time can be moved two ways (the speed bar, and "Jump ahead" in Orders).
3. **The goal makes it hard.** The player is asked to beat an autopilot sailing the same boat. In
   the 17 Dec playtest (docs/qa/new-player-playtest-2026-12.md) the result was "The autopilot beat
   you by 5.1 days". Finishing, which our kayak does on about 83% of launches, is never a win.
4. **No single look.** The title is navy, gold and a serif (Fraunces). The pages after it are
   another style; race.html is a third. Counted in the page sources: helm.html has 46 different
   font sizes and about 130 colours; voyage.html 23 and 68. Orange means both "press this" and
   "this is selected".
5. **The screens explain instead of being simple.** Each fix added a sentence, a tip or a caveat.

## The proposed order of work

1. Rebuild the sailing screen around three questions: where is she, is she all right, what can I
   do. **Done in this change, below.**
2. Make reaching Portugal the win, and beating the autopilot the bonus. John's call (asked 25 Dec).
3. One menu: Set sail, Boatyard, Records. Practice, watching and racing move to an Extras page.
   Nothing is deleted.
4. One look everywhere: the title's navy, gold and serif; one colour for "press this"; five text sizes.
5. One sentence per card; the detail behind an "i".

## Piece 1: the simple sailing view

`sea3d/src/helm/calm.ts`, markup and styles in `sea3d/helm.html`.

On a plain crossing in a motor boat that the player steers, the sea now carries two things:

- **A band at the top**: a line from the Chesapeake Bay to Portugal with her on it and the
  autopilot's boat as a ring; the day; the distance left; "65 km ahead of the autopilot"; and
  three plain readings: battery "68%", sea "Moderate, 1.7 m waves", boat "Everything working"
  (or the one thing that is not, or how many).
- **A bar at the bottom**: pause, Real time, Sail (six hours a second), Fast (a day a second),
  Skip ahead (four days a second, until the game stops for a decision), Steer, Map, More.

The instrument strip, the small chart, the Orders tab and the drawer opening by itself are not
shown. **More** brings all of them back exactly as before and is remembered in the browser;
**Simple view** goes back. `?hud=full` and `?hud=simple` say it for one visit.

Kept on purpose:

- Real time is still first of the speeds (docs/game-design.md: "Real time is always first on every
  speed bar").
- The bar's buttons press the old ones, so the clock, the keys (1 to 5, Space, O, M, F) and the
  saved voyage are untouched. An hour a second (key 2, and a crossing's first hours) has no button
  on the bar; "Sail" shows pressed for it.
- The goal card, the tips, the decision cards, the notes and the results are as they were. The
  notes, a first crossing's tip on a narrow window and the sound question sit under the band.
- Watching, racing, practice, a weather challenge, steering by satellite and the sailing yachts
  keep the full instruments for now.

Sea words by wave height: under 0.5 m Calm, under 1.25 Gentle, under 2.5 Moderate, under 4 Rough,
under 6 Very rough, else Storm.

### Before and after, counted at 1280 x 720 just after the goal card

| | Before | After |
| --- | --- | --- |
| Readings on screen | 10 (day, date, order, heading, speed, battery, wind, waves, equipment, lead) plus the chart's distance and next mark | 6 (day, distance, lead, battery, sea, boat) |
| Buttons on screen | 15 (pause, 5 speeds, order, forecast, help, 4 chart buttons, 2 tabs) | 8 |
| Panels | strip, chart, 2 tabs | band, bar, 1 tab (History nearby) |

### How it was checked

- `sea3d/tests/calm.test.ts`: the words (unit test; `npm run test:unit`, 737 pass).
- `sea3d/tools/qa/simple-view.mjs` (new): 24 checks in a headless browser with the real simulator,
  at 1280 x 720 and 390 x 844: what is shown, the bar drives the clock, Steer and Map, More is
  remembered across a reload, a watched voyage keeps the strip. All pass.
- `sea3d/tools/qa/first-crossing.mjs`: all pass. Five of its checks failed on the first build (the
  notes ran under the tip on narrow windows, the key line was hidden, and the drawer opened by
  itself for a returning player) and were fixed.
- `sea3d/tests/smoke.mjs` could not be run to its end in the thread: its Boatyard launch step timed
  out (30 s) before it reached the sailing screen, on a machine with no graphics card. CI runs it.
- The older scripts (smoke, tools/qa/*, tools/playtest/*, tools/live_site_check.mjs) now ask for the
  full instruments in their browser (`boatsim.helm.details`), so they test what they tested before.

### Independent review (25 Dec)

Read by a second reviewer before merging. Fixed from it: on a phone the orders sheet and a decision
card sat over the new bar (the hidden strip reported a height of 0; the bar now gives its own
height); the steering tip pointed at the hidden Orders tab (it now says "Steer, at the bottom");
the view is only on for the Chesapeake Bay to Portugal crossing (another start port keeps the
instruments); with the satellite link lost, Steer says "no link"; a gold focus ring; the pause
button no longer says "pressed". Left as they are: the forecast, the keys list, on-board view and
cinematic have no button in the simple view (keys F, ?, V, C work; More shows their buttons).

### Not done here

- The decision card, the Orders panel and the big chart are not restyled yet; they still use the
  old look inside the new frame.
- "Skip ahead" stops for decisions and stops, not only decisions.
- Seen on software graphics only. Nobody has looked at it on a real graphics card.

## Piece 4, first screens: one look on the sailing screen (25 Dec)

Styles only, in `sea3d/helm.html`, and only in the simple view: the decision card, the orders, a
first crossing's tip, the notes, the forecast box and the big chart now wear the band's navy, gold
and serif instead of blue glass and orange. Gold means "press this" or "this one is on". The
option buttons on a decision keep their own colours, because those match the lines on the card's
map. With More on, every panel is as it was.

Checked: `sea3d/tools/qa/simple-view.mjs` passes (24 of 24) on the new build; the decision card and the
orders looked at in a headless browser at 1280 x 720. Not yet done: the results card, the goal
card, the Set sail card, and the Boatyard, Leaderboard, Race and replay pages.


**Independent review of PR 694 (25 Dec), fixed:** hovering a gold "go" button turned it cream
with dark text on it (contrast about 1.5 to 1; at rest 8.8 to 1), because the hover rule outranked
the gold one; it now stays gold when hovered. A pressed button kept its gold border when hovered
for the same reason. The close crosses on Orders and the chart had picked up a button box; they
are bare again. Left: on a decision option the hover border is cream on three sides (the option's
colour stays on the left stripe and the ring). Not re-run in a browser after these three rules.
