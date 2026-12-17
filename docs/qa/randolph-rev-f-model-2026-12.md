# The Randolph boat's 3D model catches up with Rev F

17 Dec 2026. The Randolph team adopted Rev F on 27 Nov: their Rev E3 boat plus a small camera
in a pod on the stern post (their `docs/Design_RevF.md`). Our 3D model of their boat still
carried the fittings of 23 Nov and the solar panels of an earlier revision. John asked for it
to be brought up to date. This changes how the boat looks only: no sailing numbers change.

## What changed

- **Camera pod.** Three of their own parts are added to the stern post, between the radar
  reflector and the antenna platform (472 to 522 mm above the hull bottom): the clamp round the
  post (their P28), the camera's printed cup (P29) and its 40 mm window (drawn dark, as a lens
  reads from outside). They come from their viewer file `build-files/viewer/model.json`
  (version F, commit a190a91) through `sea3d/scripts/randolph_fittings.py`, thinned from 27,646
  triangles to 959. The camera board inside the cup is left out.
- **Which way the camera looks.** Their Rev F write-up says the camera looks aft. Their 3D
  model, and its own part note ("looking forward and 10 deg down"), put the cup ahead of the
  post with the window facing forward, 12 mm inside the cup's hood. We copied the model as published. If they turn the
  pod round, running the script again will follow.
- **Solar panels.** Since their Rev E3 the boat carries two stock 10 W panels, 380 x 250 mm, at
  670 to 1050 mm and 1090 to 1470 mm from the bow. Ours were 420 x 280 and 400 x 280. Both the
  Blender build (`build_randolph.py`) and the drawn-in-code boat (`model.ts`) now use their sizes.
- **The drawn-in-code boat** (shown only if the model file fails to load) gets a plain white
  box where the pod is.
- Nothing else moved: every part we already copied is in the same place in their Rev F file
  (checked by comparing each part's bounds before and after; none differ by 0.5 mm).
- The modem is a different model in Rev F but the same puck in the same bowl, so it draws as before.

![The stern post, before and after](screens/rev-f-2026-12-17/stern-quarter.jpg)
![From above: the narrower stock panels](screens/rev-f-2026-12-17/above.jpg)

Pictures: cloud browser with `?gl=full`, `QUALITY=low SHOTS=quarter ZOOM=16` and
`SHOTS=above ZOOM=12` of `sea3d/tools/qa/boat-look.mjs revc`. The two cameras in each pair are
not at quite the same angle (the script's drag coasts), so compare the parts, not the framing.

The same model is shown for every Randolph revision in the game (Rev B, C5, E1 and later), as
before, so the older revisions also show the camera pod.

## When their boat changes again

```
git clone --depth 1 https://github.com/sheltonr2/drone-boat /tmp/drone-boat
python sea3d/scripts/randolph_fittings.py /tmp/drone-boat/build-files/viewer/model.json
python sea3d/blender/build_randolph.py sea3d/public/models/randolph.glb
```

New parts need a line in the script's `PICK` table, and the version in
`tests/randolphLook.test.ts` needs changing to match.

## Cost

| | Before | After |
|---|---|---|
| `randolph.glb` as built (before the site build compresses it) | 1,195 kB | 1,228 kB |
| Meshes | 19 | 19 |
| Things drawn (mesh and material pairs) | 21 | 21 |
| Triangles | 49,221 | 50,180 |
| Materials | 14 | 14 |
| `randolph_fittings.json` | 98 kB, 22 parts, 8,011 triangles | 110 kB, 25 parts, 8,970 triangles |

The pod uses materials and groups the model already had, so it adds nothing new to draw each
frame, only 959 triangles. The fittings are now 30 triangles under the 9,000 limit the unit
test sets: the next part added will need another thinned further.

## Checks

- `npm run test:unit`: 701 pass, 1 of them new (`tests/randolphLook.test.ts`: the fittings are
  version F, the pod is round the post, ahead of it, between the reflector and the platform,
  and the panel sizes agree in the Blender build and the drawn-in-code boat).
- `tsc --noEmit`: clean.
- Built with `python3.11`, `bpy==4.2.0`; looked at in the Boatyard (pictures above).
- Not done: the speed guard (it cannot run in a thread sandbox; the PR's checks run it), and a
  look on a real graphics card.
