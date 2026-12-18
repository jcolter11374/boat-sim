# The hand-run smoke check and "Start a new crossing" (18 Dec 2026)

Every hand run (`workflow_dispatch`) of "3D sea page" from 17 Dec 11:44 UTC at the latest failed in
`smoke (2)` with

    FAIL: the plain Set sail card must open on You with Set sail: {"who":"You","go":"Start a new crossing"}

(runs 50045136534, 50159843288, 50209382245, 50285274749 and 50389481250). Deploys on a push skip the
smoke jobs, so the site kept deploying.

Cause: the check in `sea3d/tests/smoke.mjs` is out of date, not the page. Since #670 (26 Nov) the Set
sail button reads "Start a new crossing" while a voyage is still at sea in the browser, and the helm
checks earlier in the same shard leave one. The check still expected "Set sail".

Fix: the check reads whether the card shows "Continue your voyage" and expects "Start a new crossing"
then, "Set sail" otherwise. The rest of the check (opens on "You", short card) is unchanged.

Not run here: the smoke shard needs a full build with the boat models and several minutes in a
browser. The proof is the next hand run of "3D sea page" on main after this merges.
