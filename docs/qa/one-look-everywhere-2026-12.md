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
| Boatyard at 900 px wide or less | A new layout. The two panels were fixed on top of each other, so on a phone most of the parts could not be reached. Now the boat keeps the top 42% of the screen and the build, then the parts, scroll in the space below her, so a changed part can be seen on her. She is drawn from far enough off that her length and her aerial or mast fit. |

**Left orange on purpose:** your boat's line on every chart, her odds gauge beside it, and the kayak's own paint. There
orange means "your boat", grey the ghost.

**How it was checked** (cloud thread, software graphics):

- `npm run test:unit`: 737 pass, 0 fail. `tsc --noEmit`: clean.
- `sea3d/tools/qa/boatyard-phone.mjs` (new, about 15 s): all pass (panels, view buttons, page width, messages on top, way to sea) on a phone upright
  and sideways, a tablet and a desktop.
  Before, at 390 px, the panels overlapped (seen in a picture; the script did not exist yet).
- `sea3d/tools/qa/simple-view.mjs`: 24 of 24. `sea3d/tools/qa/short-set-sail.mjs`: 8 of 8.
- One whole crossing sailed to the results card, which read "You reached Portugal, level with the
  autopilot." That is also the first look at PR 695's headline in a browser.

**Independent review, fixed.** On a phone with a voyage saved, "Set sail" was see-through and the
rows scrolling beneath showed through it: now solid (#1f2a42). Boatyard messages ("Link copied",
"Saved") were hidden behind the stacked panels: now on top. The yachts' masts were cut off in the
narrow layout: she is now drawn further off. The first version scrolled the panels over the boat;
they now scroll below her. The results headline is 21 px again on phones (it had grown to 26). The
odds gauge is orange again, to match your boat on the chart beside it. Three leftover orange or
blue spots are gold.

**Not done.**

- The Race and voyage replay pages keep their old panels under the new top bar.
- The full-instruments view (More) keeps its old colours.
- On a phone held sideways the boat is small (the open water is under 80 px high).
- Not seen on a real graphics card or a real phone.
