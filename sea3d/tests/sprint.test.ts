import { test } from "node:test";
import assert from "node:assert/strict";
import { SPRINT_GAP_H, spanWords, sprintCard, sprintDue, sprintLevels, sprintRunCap, sprintStake } from "../src/helm/sprint.ts";
import { callName } from "../src/helm/story.ts";

const none = { stretch: false, day: false };

test("the sprint is asked for the last stretch, then for the last day, once each", () => {
  assert.equal(sprintDue(900, none, 0.9, true), null, "mid-ocean: not yet");
  assert.equal(sprintDue(300, none, 0.9, true), "stretch");
  assert.equal(sprintDue(250, { stretch: true, day: false }, 0.9, true), null, "asked already");
  assert.equal(sprintDue(110, none, 0.9, true), null, "too close for the stretch card: the last day's is near");
  assert.equal(sprintDue(60, { stretch: true, day: false }, 0.9, true), "day");
  assert.equal(sprintDue(58, none, 0.9, true), "day", "a stretch card never put does not hold up the last day's");
  assert.equal(sprintDue(40, { stretch: true, day: true }, 0.9, true), null);
  assert.equal(sprintDue(10, none, 0.9, true), null, "at the line: nothing left to gain");
});

test("no sprint without motors, or with nothing in the battery to spend", () => {
  assert.equal(sprintDue(280, none, 0.9, false), null, "a sailing boat has no power to set");
  assert.equal(sprintDue(280, none, 0.25, true), null);
  assert.equal(sprintDue(280, none, 0.3, true), "stretch");
});

test("only levels clearly above the power in force are offered", () => {
  assert.deepEqual(sprintLevels("stretch", 0), [0.5, 0.8], "on the autopilot");
  assert.deepEqual(sprintLevels("stretch", 0.5), [0.8], "already pushed to 50%");
  assert.deepEqual(sprintLevels("stretch", 0.8), [], "nothing more to ask");
  assert.deepEqual(sprintLevels("day", 0.5), [0.8, 1.0]);
  assert.deepEqual(sprintLevels("day", 1.0), []);
  assert.ok(SPRINT_GAP_H.day < SPRINT_GAP_H.stretch && SPRINT_GAP_H.stretch < 48, "this near the line the usual two quiet days are too long");
});

test("the card says how far, where the ghost is, and what a flat battery costs", () => {
  const c = sprintCard("stretch", 293, 12.4, "at_sea", [0.5, 0.8], "Stay on the autopilot (same as the ghost)");
  assert.equal(
    c.text,
    "The last stretch: 290 km to the finish line, and the ghost is 12 km behind. The battery only has to last to the line now, but run it flat and she stops until the sun charges it.",
  );
  assert.deepEqual(c.labels, ["Sprint: 50% power", "Sprint: 80% power"]);
  assert.equal(c.keep, "Stay on the autopilot (same as the ghost)");
  const d = sprintCard("day", 58, -30, "at_sea", [0.8, 1], "Keep 50% power");
  assert.match(d.text, /^The last day: 60 km to the finish line, and the ghost is 30 km ahead\./);
  assert.deepEqual(d.labels, ["Sprint: 80% power", "Flat out: 100% power"]);
  assert.match(sprintCard("day", 58, 400, "finished", [1], "x").text, /and the ghost has already finished\./);
  assert.match(sprintCard("day", 58, 400, "out", [1], "x").text, /and the ghost is out of the race\./, "a lost ghost has not finished");
  assert.match(c.title, /same route/);
  assert.match(sprintCard("day", 58, 0, "at_sea", [1], "x", true).title, /heading she holds now/);
  assert.match(sprintCard("day", 58, 1.2, "at_sea", [1], "x").text, /and the ghost is level with you\./);
});

test("each option's forecast is its time to the line, or how far it gets", () => {
  assert.equal(sprintStake({ hours: 57.2, km: 290, outcome: "arrived" }, 290, 4), "Forecast: at the line in 2 days 9 hours");
  assert.equal(sprintStake({ hours: 11.8, km: 59, outcome: "arrived" }, 59, 4), "Forecast: at the line in 12 hours");
  assert.equal(sprintStake({ hours: 96, km: 163, outcome: "at_sea" }, 296, 4), "Forecast: not there in 4 days (165 of 300 km)");
  assert.equal(sprintStake({ hours: 30, km: 20, outcome: "lost_at_sea" }, 296, 4), "Forecast: lost at sea");
  assert.equal(sprintStake({ hours: 57.2, km: 290, outcome: "arrived", soc_min: 0.31 }, 290, 4), "Forecast: at the line in 2 days 9 hours · battery down to 31%");
  assert.equal(sprintStake({ hours: 83, km: 290, outcome: "arrived", soc_min: 0.02 }, 290, 4), "Forecast: at the line in 3 days 11 hours · battery runs flat");
  assert.equal(spanWords(24), "1 day");
  assert.equal(spanWords(25), "1 day 1 hour");
  assert.equal(spanWords(0.2), "1 hour");
});

test("the results list names the sprint in the past tense", () => {
  assert.equal(callName("Sprint: 50% power"), "Sprinted for the line");
  assert.equal(callName("Flat out: 100% power"), "Went flat out for the line");
});

test("near the line the clock's runs are short until the last day's card has been put", () => {
  assert.equal(sprintRunCap(900, false, 0.9), null);
  assert.equal(sprintRunCap(150, false, 0.9), 6);
  assert.equal(sprintRunCap(40, true, 0.9), null, "asked: full speed to the line");
  assert.equal(sprintRunCap(150, false, 0.2), null, "no card can come with nothing to spend");
  assert.equal(sprintRunCap(10, false, 0.9), null, "past the card's window");
});
