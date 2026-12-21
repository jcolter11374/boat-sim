# Your crossing on the Leaderboard; Practice says what it is (21 Dec 2026)

Two of the last items of the new-player playtest (17 Dec 2026, finding 6).

## The Leaderboard had nothing of a newcomer's crossing

The Leaderboard ranks boat designs, each sailed by the autopilot on the same launch days. Since issue
#653 it also remembers the player's last crossing in their browser, but it only showed it when the
boat had a name of its own (`you.name !== r.label` in `sea3d/src/leaderboard.ts`). A newcomer sails
the plain "Our kayak", so after finishing they saw their build's row lit up and not a word about the
crossing.

Tried in a cloud browser with a finished crossing saved for the plain kayak (54.8 days, launched
23 Apr 2020):

| | Before | After |
|---|---|---|
| Top box | "Your build: Best group, about 83% finish (with 4 boats just as good)." | the same, then "Your crossing: finished in 54.8 days (launched 23 Apr 2020). The places below are for boats sailed by the autopilot, so your own crossing isn't ranked among them." |
| The kayak's row | "Our kayak" | "Our kayak", and under it "Your crossing: finished in 54.8 days (launched 23 Apr 2020)." |

Also new: when an earlier crossing in a boat of the same name, with breakdowns on, was faster than
the last one, or the last one was lost, the line ends "Your fastest in her: 52.3 days."
(`fastestCrossing` in `sea3d/src/helm/personalBest.ts` reads the personal bests the sea page already
keeps; it can be from another launch day or start port). Nothing leaves the browser, and the crossing
is still not ranked: one steered voyage is not the board's test. The top box adds the crossing only
when the build it names is the one crossed in (a link can name another build), and the group holding
that build's row opens.

Picture: `14-leaderboard-your-crossing.png` in the project files.

## Practice is a different boat, and now says so

Practice sails a 9.5 m sailing yacht by hand round marks off Annapolis. The crossing is a robot kayak
you give orders to. The words called it "Learn to steer on the Annapolis course", which reads as the
lesson for the crossing. Only words changed:

- Title and top bar hint: "Sail a yacht by hand off Annapolis. You don't need it for the crossing."
- Practice's Set sail card, beside the boat: "(a sailing yacht you steer by hand, not the boat that
  crosses the ocean)" where it said "(practice is sailed in a sailing yacht)".

Practice itself is untouched. Making it a lesson for the crossing (the kayak, orders, a storm card)
would be a new feature and is not built.

## Checks

- Unit tests 735 pass, 0 fail (new cases inside `myCrossing.test.ts` and `personalBest.test.ts`);
  `tsc --noEmit` clean.
- Independent review, 21 Dec: found the top box could put a crossing under another build's odds (a
  link naming a different build) and "Your fastest" could come from another boat or from breakdowns
  off; both fixed. Left: when the board fails its fairness check the box still says "Your boat isn't
  on the leaderboard yet" above her lit row (older words).
- Seen on the built page in a cloud browser at 1600 x 900.
