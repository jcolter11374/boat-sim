# Sculta trial: Cabo da Roca's lighthouse (28 Dec 2026)

John asked whether there were props worth building and to try Sculta for them. This is what
was tried, what was measured and what we think of the tool beside our Blender scripts.

## What Sculta is

A small 3D modelling tool written for AI agents (github.com/wrong-nebula/sculta, npm package
`sculta-3d`, version 0.5.1 released 25 Dec 2026, GPL-3.0-or-later, one author). You write a short
script of solid shapes (boxes, cylinders, lathed and lofted shapes, cuts and joins), and it
writes a .glb model and a four-view preview picture. It runs as WebAssembly under node: no
graphics card, no Python, no Blender. Before running it we read the package: no install scripts,
no dependencies, and its command line only reads and writes the files it is given.

## What was built

`sea3d/blender/cabodaroca.sculta`: the Farol do Cabo da Roca, the lighthouse at the end of the
crossing. Until now the page drew a plain stand-in for it (`drawnTower` in land/landmarks.ts:
seven boxes and cylinders). The script makes the square white tower with stone corners, the
gallery and its rail, the red lantern with glazing bars and a dome, the long keepers' building
with a tiled hip roof, windows, chimneys, a store and the yard wall. 21 named parts, 10 colours,
4,414 triangles. Only the 22 m height, the square white tower and the red lantern come from a
source (Wikipedia's page for the light); the rest is a guess from photos.

It is wired in the same way as Thomas Point: `tools/build_boats.sh` builds
`public/models/landmark_cabodaroca.glb`, the landmark names that file, and the page flashes the
part named `lamp`. If the file is missing the page draws the old stand-in.

## Numbers

| | Sculta (this lighthouse) | Blender script (Thomas Point light) |
| --- | --- | --- |
| Script length | 94 lines | 308 lines, plus 690 shared in common.py |
| Time to build the model | 0.11 s | about 10 s (the kayak takes about 3 min) |
| Tool to install | 3.4 MB from npm, needs only node | bpy 4.2 (hundreds of MB), Python 3.11, five system libraries |
| Preview picture | built in, four views, no graphics card | none: a browser screenshot, jagged in the cloud without `?gl=full` |
| Checks | says per part whether it is a closed solid; `assert` lines in the script | none built in |
| Model file | 271 KB, 0.1 MB after our Draco step | |

The first script ran with no errors on the first try. The unit tests pass (739 of 739), with the
landmark test changed to expect the new file and to check the script's lamp height against the
light's.

## In the game

`node tools/qa/roca-light.mjs <folder>` plays the finish scene at full graphics quality and takes
a picture. The light is 7 km away there, so it is about 25 pixels tall on a 1600-wide screen and
washed pale by the haze. Beside the stand-in the difference is a slightly truer outline and
nothing more: none of the windows, rail or lantern detail can be seen. In that local build the
cliff under the light was not drawn either (not looked into; the same with the stand-in).

So this prop proves the tool works end to end, but it does not make the game look better where
the game shows it today. A prop only pays for itself where the camera gets close.

## What we think

Good for: buildings, lighthouses, buoys, docks, pontoons, bollards, cranes: anything made of
straight and turned shapes with flat colours. For those it is quicker to write, far quicker to
build and check, and much lighter to install than Blender.

Not for: our boats. Hulls are curved surfaces shaped from tables of offsets, with painted
stripes; the Blender scripts do that and Sculta's shapes do not. Nor anything needing textures
(not tried) or soft, organic shapes.

Cautions: it is new (0.5.x, one author), so the version is pinned. Its licence is GPL: fine as a
separate build tool, as Blender is, but its code must not be bundled into our MIT pages. Its
warnings about parts that overlap are noise for game models. Not tried: its MCP server, large
models, curved shapes.

## Second prop: the pontoon at Cascais (same day)

The lighthouse showed that a far-off prop is wasted, so the second one is where the camera is
closest: the marina pontoon at Cascais that she comes alongside after the crossing. The town file
gives only the pontoon's outline, and the town drew it as a bare brown deck floating above the
water. `sea3d/blender/dock_kit.sculta` (80 lines, 0.12 s to build) dresses 60 m of it: concrete
floats underneath, planking, alloy edge rails and a rubber rubbing strip, four steel posts, 15
cleats, a power and water pedestal, a life ring on its board, a locker, a ladder and two fenders.
A made-up generic design from photos of marina pontoons.

`sea3d/src/land/dockKit.ts` finds the pier nearest the place's berth (`Place.berth`, the end of
the arrival's way in), lays the model along its centre line level with the berth, and turns it so
the cleats and fenders face her. Without the model file the deck stays bare, as before. Tests:
`tests/dockKit.test.ts` (placement, side, the deck height shared with land/town.ts, and that the
build makes the file). Unit tests: 743 of 743 pass.

Pictures, the same shot before and after, from the player's camera when she is alongside:

    npm run build
    node tools/qa/portugal-dock.mjs <folder> --smooth

`--smooth` is new: full-size drawing with smooth edges at the light quality level, because `--full`
is too slow without a graphics card for the scene's timing (the cut to Cascais timed out). Both
runs passed the tool's own checks (the scene plays; she lies 2.0 m off the pontoon's edge). Here
the difference is plain: the pontoon reads as a pontoon. Not checked: the look at night (the
pedestal's lamp is a lit part but nothing makes it glow on the water), or on a real graphics card.

Models after the build's Draco step: both Sculta models together 0.8 MB before, 0.3 MB after.

## Review fix: the model cache (28 Dec)

The independent review of PR 700 found that the three workflows that cache the built models
(`sea3d.yml`, `prerelease-playtest.yml`, `proofs.yml`) did not list `dock_kit.glb`, so after the
first deploy every later one that hit the cache would have shipped a bare pontoon again. The
file is now in all three lists (and `landmark_*.glb` in `proofs.yml`, which never had it).
Known and left: a Sculta failure is cached like a Blender one (the page falls back until
`sea3d/blender/**` next changes), and the fittings do not follow the earth-curve bend the piers
use, which cannot be seen at the berth.
