# The last old-style screens (25 Dec 2026)

**Why.** John, 25 Dec 2026: the game "feels a bit of a mess". This finishes piece 4 of the design
review (docs/qa/design-review-2026-12.md): one look on every screen. PRs 694 and 696 did the rest.

**What changed.** Colours and two heading faces only, in the pages' own styles.

- **Race** and **voyage replay**: navy panels, gold accent, cream text, serif page heading.
- **Full instruments** (behind More), the wheel, practice and watched voyages: the same colours, by
  changing the variables at the top of `sea3d/helm.html`.

**Kept as they were, because the colour carries meaning:** orange for boat A or your boat and blue
for boat B on maps, borders and keys; the compass key (orange order, green finish, blue wind); the
orange sail and shallow-water warnings; blue on the wheel's gauge.

**How it was checked** (cloud thread, software graphics): `npm run test:unit` 739 pass, 0 fail;
`tsc --noEmit` clean; the four screens looked at in pictures at 1280 x 720.

**Not done.** Not seen on a real graphics card. The layout of these pages is unchanged; the replay
page and Race were not looked at on a phone.
