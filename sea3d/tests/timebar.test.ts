// The speed bar at the end of a voyage (src/helm/timebar.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { drainStep, firstCallCap, lookExpect, lookPace, inStretch, runHours, runOutStep, stopStretch, voyageDone } from "../src/helm/timebar";

const REAL_TIME = 1 / 3600;

test("the speed bar stays while the voyage is still running, whoever steers", () => {
  assert.equal(voyageDone(false, false, 10, 12), false);
  assert.equal(voyageDone(false, true, 10, 12), false);
});

test("when you steer, the bar goes as soon as the simulator says the voyage is over", () => {
  assert.equal(voyageDone(true, false, 10, 12), true);
});

test("in a watched voyage the bar stays until the picture reaches the last row", () => {
  // The watch source hands over the last rows up to 72 h ahead of the picture.
  assert.equal(voyageDone(true, true, 500, 572), false);
  assert.equal(voyageDone(true, true, 571.99, 572), false);
  assert.equal(voyageDone(true, true, 572, 572), true);
  assert.equal(voyageDone(true, true, 572 - 1e-9, 572), true);
});

test("a watched voyage runs out at the chosen speed and lands exactly on the last row", () => {
  assert.ok(Math.abs(runOutStep(REAL_TIME, 1, 571, 572) - (571 + REAL_TIME)) < 1e-9); // Real time stays real time
  assert.equal(runOutStep(24, 0.5, 500, 572), 512);
  assert.ok(Math.abs(runOutStep(96, 0.1, 570, 572) - 570.1) < 1e-9); // an hour a second over the last three hours
  assert.equal(runOutStep(6, 1, 571.5, 572), 572);
  let h = 560;
  for (let i = 0; i < 400 && h < 572; i++) h = runOutStep(24, 0.05, h, 572);
  assert.equal(h, 572);
});

test("a stop with no call: the picture's last three hours play at an hour a second, whatever the speed", () => {
  const s = stopStretch(100);
  assert.deepEqual(s, { from: 97, h: 100 });
  assert.equal(inStretch(s, 96.9), false);
  assert.equal(inStretch(s, 97), true);
  assert.equal(inStretch(s, 99.99), true);
  assert.equal(inStretch(s, 100), false, "at the stop itself the stretch is over");
  assert.equal(inStretch(null, 50), false);
  // At four days a second the clock ran 72 h ahead: the picture covers 69 of them in under a
  // second, then takes three seconds over the last three hours.
  for (const rate of [6, 24, 96]) {
    let hour = 28, secs = 0, slowSecs = 0;
    const dt = 1 / 60;
    while (hour < 100 - 1e-9) {
      const slow = inStretch(s, hour);
      hour = drainStep(rate, dt, hour, 100, slow, s.from);
      secs += dt;
      if (slow) slowSecs += dt;
    }
    assert.ok(Math.abs(slowSecs - 3) < 0.1, `${rate} h/s: ${slowSecs.toFixed(2)} s over the last three hours`);
    assert.ok(secs < 3 + 69 / rate + 0.2);
    assert.ok(hour <= 100 && hour > 100 - 1e-6, "and it stops at the stop, never past it");
  }
  // Real time is never sped up to "an hour a second".
  assert.ok(drainStep(1 / 3600, 1, 98, 100, true) - 98 < 0.001);
});

test("steering, the simulator never runs more than a day between looks for a call", () => {
  assert.equal(runHours(REAL_TIME, true), 1);
  assert.equal(runHours(1, true), 1.5);
  assert.equal(runHours(6, true), 9, "the default speed is as it was");
  assert.equal(runHours(24, true), 24, "a day a second: was 36 hours");
  assert.equal(runHours(96, true), 24, "four days a second: was 72 hours, past a gale's 2-day warning");
  // Watching a recorded voyage or a race there are no calls to miss: as before.
  assert.equal(runHours(96, false), 72);
  assert.equal(runHours(24, false), 36);
});

test("during a look the picture slows to make what it has last, instead of stopping (speed, 14 Nov)", () => {
  // 4 days a second, 24 h in hand, a look expected to take 4 s: 6 h a second, so the 24 h last the look.
  assert.equal(lookPace(96, 24, 4), 6);
  assert.equal(lookPace(6, 24, 1), 6, "never faster than the speed chosen");
  assert.equal(lookPace(96, 24, 0), 48, "a look overdue: half a second's worth at a time, not all at once");
  assert.equal(lookPace(96, 0, 4), 0, "nothing in hand: nothing to play");
  assert.equal(lookPace(96, 0.01, 10), 0.05, "a crawl, never quite stopped while there is picture left");
  assert.equal(lookExpect(null, 3), 3);
  assert.equal(lookExpect(3, 5), 4);
});

test("a quiet stretch runs faster by itself, but never over a speed the player picked (playtest, 17 Dec)", async () => {
  const { QUIET_AFTER_H, QUIET_RATE, quietStepUp } = await import("../src/helm/timebar.ts");
  assert.equal(QUIET_AFTER_H, 72);
  assert.equal(QUIET_RATE, 24);
  assert.equal(quietStepUp(6, 6, false, 71), false, "not yet");
  assert.equal(quietStepUp(6, 6, false, 72), true, "three days with nothing to do");
  assert.equal(quietStepUp(6, 6, true, 200), false, "the player's own speed stands");
  assert.equal(quietStepUp(1, 6, false, 200), false, "only from the usual speed");
  assert.equal(quietStepUp(24, 6, false, 200), false, "already there");
});

test("the first days are looked over as closely on Fast as at the usual speed, until the first chase is asked", () => {
  assert.equal(firstCallCap(10, false, 120), runHours(6, true));
  assert.equal(firstCallCap(10, true, 120), Infinity);
  assert.equal(firstCallCap(120, false, 120), Infinity);
});
