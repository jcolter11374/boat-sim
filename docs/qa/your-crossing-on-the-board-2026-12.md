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
| Top box | "Your build: Best group, about 83% finish (with 4 boats just as good)." | the same, then "Your crossing: finished in 54.8 days (launched 23 Apr 2020). The places below are for boats sailed by the autopilot, so your own crossing has no place among them." |
| The kayak's row | "Our kayak" | "Our kayak", and under it "Your crossing: finished in 54.8 days (launched 23 Apr 2020)." |

Also new: when an earlier crossing in this browser was faster than the last one, or the last one was
lost, the line ends "Your fastest: 52.3 days." (`fastestCrossing` in `sea3d/src/helm/personalBest.ts`
reads the personal bests the sea page already keeps). Nothing leaves the browser, and the crossing
still gets no place: one steered voyage is not the board's test.

Picture: `14-leaderboard-your-crossing.png` in the project files.

## Practice is a different boat, and now says so

Practice sails a 9.5 m sailing yacht by hand round marks off Annapolis. The crossing is a robot kayak
you give orders to. The words called it "Learn to steer on the Annapolis course", which reads as the
lesson for the crossing. Only words changed:

- Title and top bar hint: "Sail a yacht round a short course off Annapolis. A side game: the crossing
  doesn't need it."
- Practice's Set sail card, beside the boat: "(a sailing yacht you steer by hand, not the boat that
  crosses the ocean)" where it said "(practice is sailed in a sailing yacht)".

Practice itself is untouched. Making it a lesson for the crossing (the kayak, orders, a storm card)
would be a new feature and is not built.

## Checks

- Unit tests 735 pass, 0 fail (new cases inside `myCrossing.test.ts` and `personalBest.test.ts`);
  `tsc --noEmit` clean.
- Seen on the built page in a cloud browser at 1600 x 900.
