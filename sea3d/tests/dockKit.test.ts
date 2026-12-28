// The pontoon fittings at the Cascais berth (land/dockKit.ts): where they are stood, and that the
// build makes their model.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { LANDING_WAY } from "../src/helm/dock";
import { DOCK_KIT_FILE, kitSpot } from "../src/land/dockKit";
import { PLACES } from "../src/land/place";

// The marina's outer pontoon as the town file has it (cascais.json piers[9], town frame: m east, m south).
const PONTOON: [number, number][] = [[-152.22, -70.29], [-153.94, -71.97], [-226.5, 2.68], [-224.78, 4.36]];

test("the berth that gets fittings is where the arrival ends", () => {
  const end = LANDING_WAY[LANDING_WAY.length - 1];
  assert.deepEqual(PLACES.lisbon.berth, { lat: end.lat, lon: end.lon });
});

test("the kit lies along the pontoon, level with the berth, its boat side towards her", () => {
  const [bx, bz] = [-187.1, -31.6]; // the berth in the town's frame
  const s = kitSpot(PONTOON, bx, bz)!;
  assert.ok(s.off > 2 && s.off < 4.5, `she lies ${s.off} m from the centre line`);
  // The model's x axis, turned, runs along the pontoon...
  const along = [Math.cos(s.turn), -Math.sin(s.turn)];
  const pier = [-226.5 + 152.22, 2.68 + 70.29];
  const cosine = Math.abs(along[0] * pier[0] + along[1] * pier[1]) / Math.hypot(pier[0], pier[1]);
  assert.ok(cosine > 0.999, "along the pontoon");
  // ...and its boat side (-z, turned) points at her.
  const side = [-Math.sin(s.turn), -Math.cos(s.turn)];
  assert.ok(side[0] * (bx - s.x) + side[1] * (bz - s.z) > 0.95 * s.off, "fenders and cleats on her side");
  // From the other side of the pontoon the kit turns round.
  const t = kitSpot(PONTOON, 2 * s.x - bx, 2 * s.z - bz)!;
  assert.ok(Math.abs(Math.abs(t.turn - s.turn) - Math.PI) < 1e-9);
});

test("a ring that is not a long strip gets no kit", () => {
  assert.equal(kitSpot([[0, 0], [5, 0], [5, 5], [0, 5]], 2, 8), null);
  assert.equal(kitSpot([[0, 0], [5, 0], [5, 5]], 2, 8), null);
});

test("the site's build makes the kit's model, with the deck height the town draws", () => {
  const build = readFileSync(new URL("../../tools/build_boats.sh", import.meta.url), "utf8");
  assert.ok(build.includes(`public/models/${DOCK_KIT_FILE}`));
  const script = readFileSync(new URL("../blender/dock_kit.sculta", import.meta.url), "utf8");
  assert.equal(Number(/^TOP = ([\d.]+)/m.exec(script)![1]), 0.75 + 0.35); // land/town.ts piers(): the deck's underside and thickness
});
