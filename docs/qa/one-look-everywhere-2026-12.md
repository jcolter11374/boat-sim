# One look on every card and page (25 Dec 2026)

**Why.** John, 25 Dec 2026: the game "feels a bit of a mess". The design review
(docs/qa/design-review-2026-12.md, finding 4) found no single look: the title is navy, gold and a
serif face; the other screens were blue glass with orange, and orange meant both "press this" and
"this one is on". PR 694 put the title's look on the simple sailing view. This carries it on.

**What changed.**

| Screen | Change |
| --- | --- |
| Set sail, results, arrival and practice result cards (`sea3d/helm.html`) | Navy panel, gold accent, cream text, serif headings. Done by changing the colour variables inside `.overlay` and `#arrive`, so the rules that read them follow. |
| Boatyard, Leaderboard | The same colours at the top of each page; "Boatyard" and "Your build" in the serif face. |
| Top bar, boat picker, paint picker | Orange and blue accents are now gold. The top bar is on every page, Race and the voyage replay included. |
| Boatyard at 900 px wide or less | A new layout. The two panels were fixed on top of each other, so on a phone most of the parts could not be reached. Now the boat has the top 42% of the screen, and the build, then the parts, scroll under her. She is drawn from further off so all of her fits. |

**Left orange on purpose:** your boat's line on every chart, and the kayak's own paint. There
orange means "your boat", grey the ghost.

**How it was checked** (cloud thread, software graphics):

- `npm run test:unit`: 737 pass, 0 fail. `tsc --noEmit`: clean.
- `sea3d/tools/qa/boatyard-phone.mjs` (new, about 15 s): 12 of 12 at 390, 800 and 1,280 px wide.
  Before, at 390 px, the panels overlapped (seen in a picture; the script did not exist yet).
- `sea3d/tools/qa/simple-view.mjs`: 24 of 24. `sea3d/tools/qa/short-set-sail.mjs`: 8 of 8.
- One whole crossing sailed to the results card, which read "You reached Portugal, level with the
  autopilot." That is also the first look at PR 695's headline in a browser.

**Not done.**

- The Race and voyage replay pages keep their old panels under the new top bar.
- The full-instruments view (More) keeps its old colours.
- Not seen on a real graphics card or a real phone.
