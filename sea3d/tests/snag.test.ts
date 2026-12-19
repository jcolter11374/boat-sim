import { test } from "node:test";
import assert from "node:assert/strict";
import { SNAG_GONE, describeEvent, snagGone } from "../src/replay/data.ts";

test("a snag that has worked loose is told once, when the simulator's word changes", () => {
  assert.equal(snagGone(true, false), true);
  assert.equal(snagGone(false, false), false);
  assert.equal(snagGone(true, true), false);
  assert.equal(snagGone(undefined, false), false, "the first look, or a voyage continued: nothing to tell");
  assert.equal(snagGone(true, undefined), false, "an older simulator says nothing either way");
  assert.match(SNAG_GONE, /worked loose/);
});

test("the snag's own note says it usually goes by itself", () => {
  const text = describeEvent({ h: 10, kind: "part_failed", detail: "entangled: fishing line or weed" } as never);
  assert.match(text, /slows it down\. It often works loose by itself within a few days\.$/);
});
