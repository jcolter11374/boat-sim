import { test } from "node:test";
import assert from "node:assert/strict";
import { baseOption, stakeWords } from "../src/helm/stakes.ts";

test("the options are measured against the one that changes nothing", () => {
  assert.equal(baseOption([{}, { keep: true }]), 1);
  assert.equal(baseOption([{ auto: true }, {}]), 0, "no keep: the autopilot's");
  assert.equal(baseOption([{ auto: true }, { keep: true }]), 1, "keep wins: it is what she is doing now");
  assert.equal(baseOption([{}, {}, {}]), 2, "neither: the last");
});

test("each option's forecast is said against the other, not against the ghost (playtest, 17 Dec)", () => {
  // 23 April 2020, day 22.6: "Stay on the autopilot (same as the ghost)" read "about 330 km lost to the ghost".
  const km = [540, 365];
  assert.equal(stakeWords(km, 1, 1, 125), "about 365 km towards the finish");
  assert.equal(stakeWords(km, 1, 0, 125), "about 175 km further than option 2");
  assert.equal(stakeWords([300, 365], 1, 0, 125), "about 65 km less far than option 2");
  assert.equal(stakeWords([380, 365], 1, 0, 125), "about as far as option 2", "under a quarter of a day: the same");
  assert.equal(stakeWords([-40, 20], 0, 0, 125), "about 40 km pushed back from the finish");
  assert.equal(stakeWords([1240, 0], 0, 0, 125), "about 1,240 km towards the finish");
});
