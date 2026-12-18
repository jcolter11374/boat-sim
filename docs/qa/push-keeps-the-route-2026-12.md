# A push keeps the autopilot's route, and a night's "ease off" ends in the morning (18 Dec 2026)

Found by replaying the "bold" new player (first option on every card, 4 days a second) on the
default launch day, 23 Apr 2020, our kayak, on the build of PR 681 (df47290).

## 1. "Push: 50% power" from the autopilot pointed her straight at the finish

**Before.** `pushHeading("auto")` was `"finish"`: a push taken while on the autopilot left the
autopilot's planned route for a straight line to the finish, and she stayed on it. The card said
nothing about a change of route. That line runs through the Azores, and the simulator risks 1 day in
100 of being caught by fishing boats within 150 km of land. In the replay for PR 681 she was "caught
in fishing gear near the coast" on day 41.8.

**Now.** A push from the autopilot is the order "The route" with more power: the same planned route
the autopilot (and the ghost) sails, which passes far north of the islands. It is the order "Slow
down" and a sail order already used. The button's hover text says "Same route as the autopilot,
faster" (changed after review to "The autopilot's route as planned now, faster"). A push while steering a heading of your own still keeps that heading.

**Measured** (one replay, pushes taken on days 27.6, 38.7, 44.5 and 52.4, before fix 2): the note on
day 38.4 read "Passing the Azores. The island of Faial is about 310 km to the south", and she
finished after 64.1 days (ghost 54.4).

## 2. "Ease off to 10%: slower, but lasts till sunrise" lasted for days at fast speeds

**Before.** The power goes back in the morning (`morningPower`, #660), but "morning" was read from
the sun at the moment a run of the simulator ended. At 16 hours a second or faster a run is 24 hours
long, so every reading falls at the same time of day. The night card comes when dark is close, so
that time of day was dusk, and no morning was ever seen. In the replay above: eased off on day 39.5,
still at 10% on day 44.5 ("she'd go faster than at your 10%"), and the results list said "Eased off
to 10% · lost 263 km" and "lost 303 km". PR 681's faster quiet stretches (a day a second by itself)
would have made this more common.

**Now.** While she is eased off for a night a run is at most 6 hours (`NIGHT_RUN_H`), and 18 hours
after dark the night is over whatever the sun reading says (`NIGHT_OVER_H`; the longest night on the
route is about 15 hours).

**Measured** (a second replay, same player, with both fixes): "Morning: back to 50% power, as before
the night." on days 14.1, 33.9 and 35.9, each about a day after the ease-off; the results list now
says "Eased off to 10% · lost 12 km", "lost 50 km", "lost 71 km".

## Independent review (18 Dec 2026)

Nothing serious. Changed after it:

- The skip buttons (6 hours, a day, "until something happens", "to the end") run the simulator in one
  go and did not look for the morning, so "Sail to the end" while eased off sailed the rest at 10%.
  A skip that runs past the night now sails to the night's end, puts the power back, and sails on.
  In a browser replay the "a day" skip was pressed three times with no error, but the morning had
  already come by then (card on day 39.5, "Morning: back to 80% power" on day 40.0 at 4 days a
  second), so the skip-while-eased path itself has not been seen running.
- "Same route as the autopilot" is true when she pushes, but on any order of her own the base
  station stops sending route corrections (as with "Slow down"), so over weeks her route and the
  ghost's can part. The hover text now says "as planned now". Keeping the corrections running while
  pushed is not done.
- While eased off at 4 days a second the runs are 6 hours, so the picture may slow for that one
  night (at most about 30 voyage hours). Not measured.

Unit tests: 710 pass, 0 fail (`powerCall.test.ts`: the push keeps the route; a night read only at
dusk still ends). `tsc --noEmit` clean.

## Still wrong: the islands themselves

The second replay still ended "caught in fishing gear near the coast" on day 41.8, with about
1,250 km to go, which is in the middle of the Azores. This time it was not the push. She had taken
the "gamble" card on day 5 and steered 101 degrees for two weeks, which put her well south of the
planned route; handed back, the autopilot and "The route" both head for the next mark from where she
is, and from the south that line goes through the islands. The game warns of land at 50 km
(`LAND_WARN_KM`), but the fishing risk starts at 150 km, so nothing is said in between, and nothing
offers a way round. That needs a warning card with a route round the island group; it is the next
piece of work.

How to repeat: `tools/build_site.sh`, `vite preview`, a headless Chromium with the Pyodide files
served locally (docs/qa/new-player-playtest-2026-12.md), new game from the title, key 5, click the
first option on every card.
