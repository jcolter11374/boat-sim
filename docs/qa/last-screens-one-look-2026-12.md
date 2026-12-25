# The last old-style screens (25 Dec 2026)

**Why.** John, 25 Dec 2026: the game "feels a bit of a mess". This finishes piece 4 of the design
review (docs/qa/design-review-2026-12.md): one look on every screen. PRs 694 and 696 did the rest.

**What changed.** Colours and two heading faces, in the pages' own styles, and the replay's phone layout.

- **Race** and **voyage replay**: navy panels, gold accent, cream text, serif page heading.
- **Full instruments** (behind More), the wheel, practice and watched voyages: the same colours, by
  changing the variables at the top of `sea3d/helm.html`.

**Kept as they were, because the colour carries meaning:** orange for boat A or your boat and blue
for boat B on maps, borders and keys; the compass key (orange order, green finish, blue wind); the
orange sail and shallow-water warnings; blue on the wheel's gauge.

**The replay's instrument strip on phones and tablets.** Found while checking this. On a phone the
speed bar lay across the day and heading, three readings were cut short and the top row stuck out of
the strip; on a tall tablet the last speed button ran into the day. Phones now get three rows, as on
the sailing screen, without the nine equipment icons. Tablets get slightly smaller words and a wider
speed bar. **The big map on a phone** now shows the log of what happened (breakdowns included) under the
chart; until now the log was hidden there, so a phone could not open it at all.

| `sea3d/tools/qa/replay-phone.mjs` | Before | After |
| --- | --- | --- |
| 360 x 740 | overlaps, 2 readings cut, 6 parts outside the strip | clean |
| 390 x 844 | overlaps, 3 readings cut, 6 parts outside the strip | clean |
| 820 x 1180 | "4d" button over the day | clean |
| 844 x 390 and 1280 x 720 | clean | clean |
| Live tracker 390 x 844 and 820 x 1180; replay 667 x 375 | not measured | clean |

**From the independent review, fixed here:** the "History nearby" tab on the sailing screen had lost
its dark fill (cream on bright sky, about 1.2 to 1, now on 86% navy); "Watch again" turned orange under
the mouse; the replay's strip, drawer and map box still had the old blue glass.

**How it was checked** (cloud thread, software graphics): `npm run test:unit` 739 pass, 0 fail;
`tsc --noEmit` clean; `simple-view.mjs` 24 of 24; `replay-phone.mjs` all pass; pictures looked at for
the four screens at 1280 x 720 and for Race and the replay on a phone.

**Not done.** Not seen on a real graphics card or a real phone. The live tracker was checked on its
demo feed. On a small phone held sideways the big map still covers part of the strip.
