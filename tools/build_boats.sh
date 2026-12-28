#!/usr/bin/env bash
# The detailed Blender boats and landmarks (sea3d/blender/build_*.py) as .glb files in
# sea3d/public/models, with Blender as a headless Python module (bpy 4.2, which
# needs Python 3.11). Shared by the Pages deploy (sea3d.yml) and the pre-release
# playtest, so a PR that changes a boat script plays the boats it will deploy.
# Both run it only on a cache miss; if it fails, the page falls back to its
# drawn-in-code boats.
set -euo pipefail
cd "$(dirname "$0")/../sea3d"
# Cabo da Roca's lighthouse is a Sculta script, not a Blender one (a trial, Dec 2026:
# docs/qa/sculta-trial-2026-12.md). Sculta is a small WebAssembly tool run by node; it takes
# about a second, so it goes first. If it fails the page draws its plain tower instead.
mkdir -p public/models
npx --yes sculta-3d@0.5.1 eval --strict --scene --out public/models/landmark_cabodaroca.glb blender/cabodaroca.sculta > /dev/null \
  || echo "warning: Sculta did not build landmark_cabodaroca.glb; the page will draw the plain tower"
# The fittings of the pontoon at Cascais where she comes alongside (land/dockKit.ts).
npx --yes sculta-3d@0.5.1 eval --strict --scene --out public/models/dock_kit.glb blender/dock_kit.sculta > /dev/null \
  || echo "warning: Sculta did not build dock_kit.glb; the pontoon stays a bare deck"
sudo apt-get update -qq
sudo apt-get install -y -qq libxrender1 libxi6 libxkbcommon0 libsm6 libgl1 > /dev/null
python -m pip install -q bpy==4.2.0 pillow numpy
python blender/build_kayak.py public/models/kayak.glb
python blender/build_randolph.py public/models/randolph.glb
for s in cat semisub board; do python blender/build_shapes.py $s public/models/shape_$s.glb; done
for b in cruiser dinghy beachcat drone rower pearson; do python blender/build_stock.py $b public/models/stock_$b.glb; done
python blender/build_landmarks.py thomaspoint public/models/landmark_thomaspoint.glb
