# More decisions in a quiet crossing: the sprint for the line (18 Dec 2026)

## Why

The December playtest's last open item: a cautious crossing (never steer, always the safest option)
had three "Your call" cards in 54 days, and none after the middle of the ocean. She simply arrived.
New kinds of decision are John's design call, so this note puts three in front of him and builds the
one recommended, on a branch, for him to accept or redirect.

## Three kinds of decision the simulator could honestly ask

All three come from things the simulator already models, so each has a real price and none is a
quiz.

1. **Sprint for the line (built here, recommended).** Over the last stretch the battery only has to
   last to the finish, so how hard to push the motors is a real call. It comes up in every crossing
   of a boat with motors, at the moment a crossing most lacks one: the end.
2. **Something is caught on her.** The simulator already rolls for fishing line or weed wrapping the
   hull (3 days in 1,000, twice that in the Gulf Stream; `vessel/hazards.py` `entangle_per_day`). It
   triples her drag until it works loose, about one day in two. Today the player only sees the
   equipment light. A card could offer "stop and run the motors backwards to shake it off" against
   "carry on and wait". It needs a new rule in the simulator for how well shaking works, which
   would be a guess until the Randolph team or a sea trial gives a number, and it would come up in
   about one crossing in five.
3. **Dull days ahead: bank the battery.** When the forecast shows two or three days of thick cloud,
   ask whether to ease off now (slower, but she keeps calling home) or keep the pace and risk a flat
   battery. It uses only what the page already has (the forecast's sunlight). It is close to the
   existing night card, so it adds least that is new.

## What the sprint is, and the measurement behind it

`scripts/qa/sprint_for_the_line.py` sails our kayak on the autopilot (breakdowns off) until she is
within a set distance of the finish, asks the game's own forecast look what more power would do,
and then really sails each power level to the line in the true weather. Hours to the line:

From about 300 km out (autopilot cruise is 25% power):

| Launch day | Autopilot | 50% | 80% | 100% |
|---|---|---|---|---|
| 15 Apr 2020 | 86.2 | 75.3 | 91.5 | 109.7 |
| 23 Apr 2020 | 75.5 | 68.2 | 91.7 | 111.5 |
| 1 May 2020 | 64.5 | 57.0 | 63.8 | 81.5 |
| 15 May 2020 | 120.3 | 96.8 | 232.7 | not in 12 days |
| 1 Jun 2020 | 159.2 | 178.3 | 228.7 | 253.3 |
| 15 Jun 2020 | 71.2 | 63.3 | 87.5 | 92.2 |

From about 60 km out:

| Launch day | Autopilot | 50% | 80% | 100% |
|---|---|---|---|---|
| 23 Apr 2020 | 15.5 | 13.7 | 11.5 | 10.5 |
| 15 May 2020 | 36.3 | 29.3 | 20.2 | 22.7 |
| 15 Jun 2020 | 17.2 | 14.5 | 12.2 | 11.2 |

So: from 300 km, 50% won by 7 to 23 hours on five days and lost 19 hours on one; 80% and 100% ran
the battery flat and were slower than doing nothing on five days of six, by up to 4.7 days. From
60 km, more power always won (4 to 16 hours), but flat out ran her flat short of the line on one
day of three and came in behind 80%. The script's forecast look (2 days; the card's is 4 days, not
measured here) picked the option that really was fastest on four of the six days from 300 km (on
1 Jun it put 50% first and the autopilot was; on 15 Jun it put 80% first and 50% was), and on two
of the three from 60 km. That is a decision with a right answer that changes with the day, and a
forecast that is mostly but not always right.

## What changed

- **A new "Your call" card, kind `sprint`** (`sea3d/src/helm/sprint.ts`, wired in `helm.ts`
  `decisionDue`). Asked twice a crossing at most: "The last stretch" the first time she is within
  300 km of the finish (offers 50% and 80%), and "The last day" within 60 km (offers 80% and 100%).
  Each option's forecast line gives its time to the line and what it does to the battery ("battery
  runs flat" under 15%). Only for boats with motors, with 30% or more in the battery, not in a
  challenge, not while riding out a storm. Levels at or under her present power are left out. The
  card has no map: every option sails the same route, and without it three options fit a 720 px
  high window (with it the third option sat under the time bar).
- A sprint keeps the autopilot's route and only adds power, as the push card does. The night card
  ("ease off to 10%?") may follow a sprint after 12 hours, as it does after a push.
- Near the line (160 km) the clock's runs of the simulator are capped at 6 hours until the last
  day's card has been put, so a fast clock does not step over its 45 km window.
- The results list says "Sprinted for the line" or "Went flat out for the line".

### Found on the way and fixed: a storm dodge never ended

Replaying the cautious player on this branch's first build, she took "Turn north (020°)" on the
storm card of day 6 (an option PR 681 added), the storm passed, and she kept sailing 020° until she
ran aground on Nova Scotia on day 13.1. "Slow down and ride it out" has gone back to the earlier
order by itself since #654; a dodge only left a note ("Aim at the finish again when you're ready").
Now a dodge ends the same way: once the blow has passed she goes back to the order from before
("She's back on the autopilot, as before." / "She's back on her course from before."), unless an
order has been given since. With the fix the same player dodged on day 6 and finished.

### Independent review, and what it changed

- **"It has passed" could be said before the storm came.** The test was 18 hours since the card,
  calm now and nothing rough in the next 12 hours; a card asked 42 hours ahead passed it at 18
  hours. For "hold" and "slow" that only cost an early note; with a dodge it would have turned her
  back into the blow. The reviewer's emulation found it on 3 of 6 cards (23 Apr day 6.25; 15 May
  days 1.75 and 17.5). Now the spell also waits for the hour the forecast first had it rough.
  Replayed: the day-6 dodge of 23 Apr now ends on day 10.1 ("She's back on the autopilot, as
  before"), not about day 7.
- A dodge, then "slow down" on a second card while still dodging, kept the dodge heading for good:
  both now go back to the order from before the first.
- A dodge or slow-down chosen while eased off for the night goes back to the power from before the
  night, not to 10%.
- A dodge is saved as a dodge, so its note is right after "Continue your voyage".
- "Still dodging, as you chose" is said only while she is.
- A ghost that was lost is "out of the race", not "already finished".
- The 6-hour cap near the line applies only while the last day's card can still come.
- Card words: "on the heading she holds now" when she steers herself; "Keep 50% power" when she
  is already pushed.

Left as they are: `asked` flags are not kept over a reload (the Stream's are not either), so a
sprint card can be asked again after "Continue your voyage"; a second blow less than 1 m worse
than the last one answered gets a note, not a card (so since #654).

## Checks

- Unit tests: 732 pass (was 725), after the review's fixes too, with new `sea3d/tests/sprint.test.ts`. `tsc --noEmit` clean.
- Played in a cloud browser (default launch day 23 Apr 2020, our kayak, always the last option
  except on the sprint cards):
  - took 50% on the last-stretch card (at 230 km, forecast "2 days 9 hours" against the autopilot's
    "2 days 16 hours"): finished on day 54.0, the ghost on 54.4;
  - stayed on the autopilot at the last stretch and took 80% on the last-day card (forecast
    12 hours against 18): finished on day 54.8 (she was 45 km behind the ghost when asked).
  - That crossing had 6 cards; the last two were the sprint's.
  - after the review's fixes, the same player again: dodge from day 6.0 to 10.1, 6 cards, both
    sprint cards, finished on day 56.5 (the ghost 54.4; the longer dodge cost her about 2 days).
- Not checked: a sprint with one motor dead; the cards on a boat other than our kayak; a phone.
  The speed guard cannot run in a cloud thread; read it from the PR's checks.

## Seen, not fixed here

The results list said "Sprinted for the line · gained 45 km on the ghost" for a call made 45 km
behind a ghost that finished minutes later: the list counts the gap closing after the ghost has
stopped at the line as a gain. (Fixed afterwards: `docs/qa/calls-after-the-ghost-finished-2026-12.md`.)
