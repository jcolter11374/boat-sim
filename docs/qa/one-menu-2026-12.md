# One menu: Practice moves under More (25 Dec 2026)

Piece 3 of the design review of 25 Dec 2026 (John: "It feels a bit of a mess"; the review itself is
docs/qa/design-review-2026-12.md, in PR 692).

**Why.** The title says "Build a small robot boat and sail it across the Atlantic", and then offered
three doors of equal size: Set sail, Boatyard and Practice. Practice is a different boat (a 9.5 m
yacht steered by hand off Annapolis) and its own line already said "You don't need it for the
crossing". A new player could not tell it was a side game from the menu.

**What changed.** The title and the top bar now lead with two things, Set sail and Boatyard.
Practice is the first link under More, with Watch a voyage, Race it, Leaderboard and Credits.
Nothing is removed and no address changes (`helm.html?practice` as before).

**Not done.** "Records" in the review's drawing (your own best crossings as a main menu item) needs
the Leaderboard page reworked first: today it ranks boat designs, so it stays under More under its
own name.

**Checked.** `npm run test:unit`: 736 pass, 0 fail (tests/topbar.test.ts updated). The title and the
Boatyard's bar looked at in a headless browser at 1280 x 720 with More open: Set sail, Boatyard;
More holds Practice, Watch a voyage, Just watch the sea, Race it, Leaderboard, Credits.
tests/smoke.mjs's title check is updated to the new menu; CI runs it.
