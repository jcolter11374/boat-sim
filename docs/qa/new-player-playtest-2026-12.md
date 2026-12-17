# Playing the whole game as a new player (17 Dec 2026)

John, 17 Dec 2026, approved "a playtest of the whole game as a new player" to show what still feels
unfinished, after calling the game incomplete, overly complicated and short on features (24 Nov).

## How it was played

Main at 7ab405a, built with `tools/build_site.sh`, served with `vite preview`, played in headless
Chromium (software drawing, 1280 x 720) with nothing saved, Pyodide served from disk. No Blender boat
models in a local build, so the boats are the fallback shapes. Every screen was read as text and looked
at as a picture. Two crossings on the default launch day (23 Apr 2020) were played to their end:

1. **As the tips say.** Set sail, read the goal, took "Bend 30° south" at the first decision, pressed
   the right arrow once when the steering tip said to, then answered every card with its first option.
2. **Cautious.** Never steered, always took the last (safest) option.

Then the title as a returning player, the Set sail card, the Boatyard (one part opened, a test started),
Practice (the triangle course) and the More menu (Watch a voyage, Race it, Leaderboard).

## What happened

| | Crossing 1 (as the tips say) | Crossing 2 (cautious) |
|---|---|---|
| Decisions asked | 7 in 62.7 days | 6 in 59.5 days |
| Ended | washed ashore at 28.80N 17.99W (the Canary Islands), 1,234 km short | finished, 5.1 days behind the ghost |
| Notes shown | about 90, of which 40 "Battery ran flat" and 18 "the forecast favours the autopilot" | about 25 |
| Real time at four days a second | 4 min 47 s | 3 min 30 s |

## Problems, worst first

1. **One arrow key lost the boat.** The steering tip tells a newcomer to press an arrow. One press leaves
   her on that compass heading (100°) for the rest of the crossing. Nothing stopped the clock to say so:
   18 small notes said "the forecast favours the autopilot ... open Orders", the Orders button that hands
   her back was labelled only "Autopilot", and she sailed 58 days on 100° onto the Canaries. The results
   card then said "This was one of the unlucky ones". **Fixed in this change** (below).
2. **The choices do not give a reason to choose.** "Slow down and ride it out" showed the same worst
   waves as "Hold course" (4.6 m and 4.6 m) and a loss of 50 to 275 km: nothing to gain. "Stay on the
   autopilot (same as the ghost)" is forecast to lose 330 km to the ghost, and the results list "Stayed
   on the autopilot · lost 193 km to the ghost", because the gap from an earlier call is charged to each
   later one. A cautious player loses by five days and cannot tell which call did it. Not fixed here.
3. **Long stretches with nothing to do.** Six or seven decisions in sixty days; in crossing 2 nothing
   was asked between day 22.6 and day 42.8. Two stops ("The backup computer box failed", "Water is
   getting into the hull") pause the clock with nothing to decide and no word on what they cost. The
   crossing is mostly watching a number. This is the "short on features" John named. Not fixed here.
4. **The same note over and over.** "Battery ran flat" 40 times, one a day. "You also eased off for the
   night and eased off for the night." **Fixed in this change.** Still there: notes arrive out of time
   order (a day 23.6 note above a day 22.7 one), and the first note of every crossing is "The battery is
   down to 66%" while the instrument beside it reads 90%.
5. **Words that mislead.** "You · Crossed the race's finish line" at day 56.3 with 1,500 km still to
   go (the line is long; the target is one spot on it), six days before she was lost. The launch day
   labelled "Calm" has waves to 5.9 m and eight knockdowns. The finish, when it falls at night, is a
   black screen with a few lights. Not fixed here.
6. **Boatyard, Practice and the Leaderboard stand apart from the crossing.** The Boatyard's link out
   is "Watch a voyage", not "Sail her". Its part names are trade names ("Pixhawk plus a separate
   safe-mode box", "em-trak B921, Class B"). Practice teaches sailing a yacht with sails round three
   marks, which the crossing never asks for. The Leaderboard ranks boat designs, so a finished crossing
   has nowhere to be seen. "Play again" sails the same day again at once, with the Orders panel open
   and about 20 pieces of text. Not fixed here.

What worked: the title (three choices, "Start here"), the goal card, "Nothing to do yet", the first
decision's tip, the chart, the Cascais arrival, the Boatyard's part pickers and its six-launch test.

## Fixed in this change

- The steering tip now says "that takes her off the autopilot, and she keeps going that way until you
  hand her back. The Orders panel on the left has the button." (`helm/guide.ts`).
- In Orders, off the autopilot, the order reads "Steering 100°, until you change it" and the button
  reads "Hand back to the autopilot" (`showOrder` in `helm.ts`).
- The first time in a spell of steering yourself that the forecast favours the autopilot, the clock
  stops and asks: "she is still sailing your 100°, not on the autopilot ... Hand her back?" (`handBackCard`,
  `handBackSay` in `helm/powerCall.ts`). After that the note, at most once every four days (it came daily).
- The same event note is told three times, then once every four days (`repeatGapH` in `helm/story.ts`).
- "eased off for the night twice", not the same words joined by "and" (`countedList`).
- Asked to hand her back, kept your own order, and lost her while the ghost got there: the results say so,
  in place of "unlucky". Only then: a loss after one of the game's own cards, or from base, reads as before.

An independent review of the first commit found three edge bugs (the results line blamed every loss off
the autopilot, base mode included; the Azores card did not reset "asked"; a daily repeat lost its sound
and flash with its note) and they are fixed in the second commit.

## Measured

Crossing 1 replayed on the fixed build, the same key presses and the same first-option answers:

| | Before | After |
|---|---|---|
| Asked to hand her back | never (18 notes) | day 8.5, a card |
| Day 30 against the ghost | 702 km behind, on Steer 100° | 166 km ahead, on the autopilot |
| "Battery ran flat" after a push ran her flat | every day | days 38.6, 39.6, 39.9, then not until 44.7 |

Pictures: `docs/qa/screens/new-player-playtest-2026-12/` (cloud pictures: software drawing, so jagged).
Unit tests: 703 pass (`tests/powerCall.test.ts`, `tests/story.test.ts`, `tests/guide.test.ts` cover the new words and rules).
Not measured: the "about five minutes" on the title's Start here line, which needs a real graphics card.
