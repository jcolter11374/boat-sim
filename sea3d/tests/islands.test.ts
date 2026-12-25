import { test } from "node:test";
import assert from "node:assert/strict";
import { AZORES_ISLANDS, ISLANDS_LOOK_KM, NEAR_KM, along, fishingAhead, intoFishing, islandsText } from "../src/helm/islands.ts";

const FINISH: [number, number] = [39.5, -13.5];

test("from south-west of the Azores the line to the finish runs into the fishing waters", () => {
  const a = fishingAhead([36.5, -34.5], FINISH);
  assert.ok(a, "asked");
  assert.ok(a.km > 0 && a.km <= ISLANDS_LOOK_KM);
  assert.ok(a.passKm < NEAR_KM);
  assert.ok(AZORES_ISLANDS.some((i) => i.name === a.island));
});

test("the autopilot's usual route, far to the north, is not asked about", () => {
  assert.equal(fishingAhead([43, -40], FINISH), null);
  assert.equal(fishingAhead([42.5, -33], FINISH), null);
});

test("not asked while the islands are still more than five days off, nor once she is among them or past", () => {
  assert.equal(fishingAhead([36.5, -50], FINISH), null, "too far west yet");
  assert.equal(fishingAhead([38.3, -29.5], FINISH), null, "already in the fishing waters");
  assert.equal(fishingAhead([38, -20], FINISH), null, "past them");
});

test("a heading of her own is followed as a straight line", () => {
  assert.ok(fishingAhead([38.5, -36], 90), "due east from 38.5 N runs at the islands");
  assert.equal(fishingAhead([38.5, -36], 270), null, "due west sails away from them");
  assert.equal(fishingAhead([33, -36], 90), null, "due east at 33 N passes far to the south");
});

test("along() goes the distance asked", () => {
  const p = along([38, -36], 90, 100);
  assert.ok(Math.abs(p[0] - 38) < 0.05 && Math.abs(p[1] - -34.86) < 0.05);
});

test("the card says how close, to which island, and what is at stake, in plain words", () => {
  const t = islandsText({ km: 310, island: "Faial", passKm: 44 }, true);
  assert.match(t, /about 40 km from Faial/);
  assert.match(t, /waters within 150 km of the Azores, about 300 km ahead/);
  assert.match(t, /fishing boats/);
  assert.match(t, /Go round\?$/);
  assert.match(islandsText({ km: 310, island: "Faial", passKm: 44 }, false), /her course passes/);
});

test("a heading from north of the islands down into them is caught (the playtest's 118 degrees)", () => {
  assert.ok(intoFishing([41.3, -29], 118));
  assert.equal(intoFishing([41.3, -29], 80), false, "east-north-east stays clear");
  assert.ok(intoFishing([38.3, -29.5], 80), "already among them: nothing is offered");
});
