// The Randolph boat's look (24 Nov 2026): her colours stay in step between the Blender build, the
// repaint table and the drawn-in-code boat, and the fittings copied from the Randolph team's own
// model (blender/randolph_fittings.json, made by scripts/randolph_fittings.py) stay small, in
// place, and few enough to draw cheaply. See docs/qa/boat-look-2026-11.md.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BUILT } from "../src/boats/paint";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const hex = (n: number) => `0x${n.toString(16).padStart(6, "0")}`;

test("the Randolph boat's colours agree in the build, the repaint table and the drawn-in-code boat", () => {
  const b = BUILT.randolph;
  const build = read("../blender/build_randolph.py").toLowerCase();
  const paint = /paint = hullpaint\(top=(\w+), deck=(\w+), boot=(\w+), bottom=(\w+)\)/.exec(build);
  assert.ok(paint, "build_randolph.py still has its PAINT line");
  const val = (s: string) => (s === "hivis" ? Number(/hivis = (0x[0-9a-f]+)/.exec(build)![1]) : Number(s));
  assert.deepEqual(paint.slice(1).map(val), [b.top, b.deck, b.boot, b.bottom]);
  const model = read("../src/boats/model.ts");
  assert.ok(model.includes(`kit.hull(R, { top: ${hex(b.top)}, deck: ${hex(b.deck)}, bottom: ${hex(b.bottom)}, boot: ${hex(b.boot)} })`), "model.ts buildRandolph paints the same hull");
});

interface Part {
  id: string;
  group: string;
  mat: string;
  nv: number;
  nf: number;
  pos: string;
  idx: string;
}
const file = JSON.parse(read("../blender/randolph_fittings.json")) as { source: string; their_version: string; parts: Part[] };
const i16 = (b64: string) => {
  const u = Buffer.from(b64, "base64");
  return new Int16Array(u.buffer, u.byteOffset, u.byteLength / 2);
};
const u16 = (b64: string) => {
  const u = Buffer.from(b64, "base64");
  return new Uint16Array(u.buffer, u.byteOffset, u.byteLength / 2);
};

test("the copied fittings say where they came from", () => {
  assert.match(file.source, /sheltonr2\/drone-boat/);
  assert.match(file.source, /MIT/);
  assert.ok(file.their_version);
  assert.match(read("../../THIRD_PARTY_NOTICES.md"), /randolph_fittings\.json/);
});

test("the fittings are whole, on the boat, and thin enough to draw cheaply", () => {
  let triangles = 0;
  for (const p of file.parts) {
    const pos = i16(p.pos);
    const idx = u16(p.idx);
    assert.equal(pos.length, p.nv * 3, p.id);
    assert.equal(idx.length, p.nf * 3, p.id);
    assert.ok(idx.every((i) => i < p.nv), `${p.id}: every corner is a point it has`);
    triangles += p.nf;
    for (let i = 0; i < pos.length; i += 3) {
      const [x, y, z] = [pos[i] / 1e4, pos[i + 1] / 1e4, pos[i + 2] / 1e4]; // m: aft from the bow, up from the hull bottom, to port
      assert.ok(x > 0.2 && x < 1.75 && y > -0.5 && y < 0.8 && Math.abs(z) < 0.2, `${p.id}: a point at ${x}, ${y}, ${z} is off the boat`);
    }
  }
  assert.ok(triangles <= 9000, `${triangles} triangles: their print-ready parts are meant to be thinned to a few hundred each`);
});

test("the fittings add few things to draw, and move with the right part", () => {
  const groups = new Set(file.parts.map((p) => `${p.group}/${p.mat}`));
  // One mesh per group and material; each is drawn every frame, and again for shadows.
  assert.ok(groups.size <= 8, [...groups].join(" "));
  const of = (id: string) => file.parts.find((p) => p.id === id)!.group;
  assert.equal(of("P02"), "vane"); // the wind-vane arm turns with the vane
  assert.equal(of("P10a"), "flap"); // the tail fin is found by name (boats/gear.ts)
  assert.equal(of("P10b"), "flap");
  assert.equal(of("P08"), "wing"); // the spar clamp turns with the wing
  // One rudder on the centreline: the Boatyard copies it and moves each 0.1 m out for the twin.
  for (const p of file.parts.filter((q) => q.group === "rudder")) {
    const pos = i16(p.pos);
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 2; i < pos.length; i += 3) {
      lo = Math.min(lo, pos[i]);
      hi = Math.max(hi, pos[i]);
    }
    assert.ok(Math.abs(lo + hi) / 2e4 < 0.002, `${p.id} sits on the centreline`);
  }
});

test("the Randolph boat carries their Rev F camera pod and Rev E3 solar panels", () => {
  // Change this when the fittings are made again from a later revision of their model.
  assert.equal(file.their_version, "F");
  // The pod: clamp P28 round the stern post, housing P29 ahead of it, the window at its forward end.
  const box = (id: string) => {
    const part = file.parts.find((p) => p.id === id);
    assert.ok(part, `${id} is in the fittings`);
    assert.equal(part.group, "fixed", `${id} is fixed to the hull`);
    const pos = i16(part.pos);
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i++) {
      lo[i % 3] = Math.min(lo[i % 3], pos[i] / 1e4);
      hi[i % 3] = Math.max(hi[i % 3], pos[i] / 1e4);
    }
    return { lo, hi };
  };
  const clamp = box("P28");
  const cup = box("P29");
  const windowGlass = box("camwindow");
  assert.ok(clamp.lo[0] < 1.53 && clamp.hi[0] > 1.53, "the clamp is round the stern post (x 1.53 m)");
  assert.ok(cup.hi[0] <= clamp.lo[0] + 0.002, "the camera housing is ahead of the clamp");
  assert.ok(windowGlass.lo[0] < cup.lo[0] + 0.02, "the window is at the housing's forward end");
  // Between the radar reflector (up to 0.47 m) and the antenna platform (from 0.548 m).
  for (const b of [clamp, cup]) assert.ok(b.lo[1] > 0.47 && b.hi[1] < 0.548, "the pod sits between the reflector and the platform");
  // Two stock 10 W panels, 380 x 250 mm, the same in the Blender build and the drawn-in-code boat.
  const build = read("../blender/build_randolph.py");
  const model = read("../src/boats/model.ts");
  for (const [name, x0, x1] of [["panel_fwd", "0.67", "1.05"], ["panel_aft", "1.09", "1.47"]]) {
    assert.ok(build.includes(`panel("${name}", ${x0}, ${x1}, 0.25, deck, 4, 2)`), `${name} in build_randolph.py`);
    assert.ok(model.includes(`kit.panel(g, ${x0}, ${x1}, 0.25, rDeck, 4, 2);`), `${name} in model.ts`);
  }
});
