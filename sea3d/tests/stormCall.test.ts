import { test } from "node:test";
import assert from "node:assert/strict";
import { DODGE_CALMER_M, knockWords, stormKeep, stormNote, type StormOpt } from "../src/helm/stormCall.ts";

const hold = (hs: number | null, knock?: number, soc?: number): StormOpt => ({ kind: "hold", hs, knock, soc });
const dodge = (hs: number | null, knock?: number): StormOpt => ({ kind: "dodge", hs, knock });
const slow = (hs: number | null, knock?: number, soc?: number): StormOpt => ({ kind: "slow", hs, knock, soc });

test("turning away is offered only when the forecast says it is calmer (1 April 2020)", () => {
  assert.equal(DODGE_CALMER_M, 0.75);
  assert.deepEqual(stormKeep([hold(5.4), dodge(5.6), slow(5.4)]), [true, false, true], "day 1.4: turning was rougher (no knockdown figure: slowing stays, as before)");
  assert.deepEqual(stormKeep([hold(8.8), dodge(8.3), slow(9.0)]), [true, false, true], "day 17.3: 0.5 m calmer is not enough");
  assert.deepEqual(stormKeep([hold(6.1), dodge(5.3)]), [true, true], "0.8 m calmer: a real choice");
  assert.deepEqual(stormKeep([hold(null), dodge(null), slow(null)]), [true, true, true], "no forecast: ask as before");
  assert.deepEqual(stormKeep([hold(5.4), dodge(5.6)]), [true, false]);
});

test("an option stays only if it buys something: fewer knockdowns, or a battery that would otherwise run down (playtest, 17 Dec)", () => {
  // 23 April 2020, day 4.4: slowing showed the same worst waves and only a loss.
  assert.deepEqual(stormKeep([hold(4.6, 3.1, 0.43), slow(4.6, 3.0, 0.65)]), [true, false], "slowing saves no knockdown and the battery was never low: nothing to choose");
  assert.deepEqual(stormKeep([hold(5.2, 4.0, 0.4), slow(4.9, 2.6, 0.6)]), [true, true], "slowing keeps her out of the worst: 1.4 fewer knockdowns");
  assert.deepEqual(stormKeep([hold(5.2, 4.0, 0.12), slow(5.2, 4.0, 0.3)]), [true, true], "holding course would run the battery down to 12%: slowing is a battery choice");
  assert.deepEqual(stormKeep([hold(5.0, 3.0), dodge(4.6, 1.5)]), [true, true], "0.4 m calmer but half the knockdowns: a real way round");
  assert.deepEqual(stormKeep([hold(5.0, 3.0), dodge(4.6, 2.5)]), [true, false], "half a knockdown saved is not a reason");
  assert.deepEqual(stormKeep([hold(5.0, 0.4), dodge(4.9, 0.1)]), [true, false], "nothing much expected either way");
  assert.deepEqual(stormKeep([hold(6.0, 2.0), dodge(5.0, 3.0)]), [true, false], "a metre calmer but more knockdowns expected: no way round");
  assert.deepEqual(stormKeep([hold(6.0), dodge(5.0, 3.0), slow(6.0, 2.0)]), [true, true, true], "no count for holding course: judged on waves, slowing stays");
  assert.deepEqual(stormKeep([hold(6.0), dodge(5.0), dodge(5.1)]), [true, true, false], "two ways round and no counts: the calmer one");
  assert.deepEqual(stormKeep([hold(6.0, 5.0), dodge(5.0, 3.0), dodge(4.8, 1.0), slow(6.0, 5.0, 0.5)]), [true, false, true, false], "two ways round: only the safer one is offered");
});

test("the risk is said as a count", () => {
  assert.equal(knockWords(0.1), "a knockdown is unlikely");
  assert.equal(knockWords(0.9), "about 1 knockdown expected");
  assert.equal(knockWords(3.6), "about 4 knockdowns expected");
});

test("with only \"hold course\" left, a note", () => {
  assert.equal(stormNote("A gale is forecast here in about a day."), "A gale is forecast here in about a day. The forecast shows no calmer way round, so she holds course.");
});
