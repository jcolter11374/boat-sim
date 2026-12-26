import { test } from "node:test";
import assert from "node:assert/strict";
import { EASE_POWER, NIGHT_OVER_H, PUSH_LEVELS, SUNRISE_GHI, morningPlan, morningPower, HAND_BACK_NOTE_GAP_H, handBackCard, handBackNote, handBackSay, nightLine, nightOpener, pickPush, powerAfter, pushCard, pushHeading, pushOrders, worthAskingAgain } from "../src/helm/powerCall.ts";

const sail = (lead_km: number, soc_min: number, power?: number) => ({ hours: 96, stw: 1, soc: 0, km: 400, outcome: "at_sea", lead_km, soc_min, power });

test("a push keeps the autopilot's planned route, and keeps a heading of yours", () => {
  assert.equal(pushHeading("auto"), "route");
  assert.equal(pushHeading(95), 95);
  assert.equal(pushHeading("route"), "route");
});

test("the look tries more power only when there is battery to spend and motors to spend it", () => {
  assert.deepEqual(pushOrders("auto", 0.25, 0.8, true), PUSH_LEVELS.map((power) => ({ heading: "route", power })));
  assert.deepEqual(pushOrders("auto", 0.25, 0.49, true), [], "under half a battery: nothing to spend");
  assert.deepEqual(pushOrders("auto", 0.25, 0.9, false), [], "a boat under sail alone");
  assert.deepEqual(pushOrders(100, 0.5, 0.9, true), [{ heading: 100, power: 0.8 }], "only levels above the power in force");
  assert.deepEqual(pushOrders(100, 0.8, 0.9, true), []);
});

test("a push is a call only when it gains a quarter of a day and the battery pays for it", () => {
  const now = sail(0, 0.6);
  // 100 km a day: 40 km is 0.4 day.
  const ask = pickPush(now, [sail(40, 0.1, 0.5), sail(20, 0.0, 0.8)], 100);
  assert.equal(ask?.push.power, 0.5, "the level the forecast puts furthest ahead");
  assert.ok(Math.abs(ask!.gainDays - 0.4) < 1e-9);
  assert.equal(pickPush(now, [sail(20, 0.1, 0.5)], 100), null, "0.2 day: not worth stopping the clock");
  assert.equal(pickPush(now, [sail(40, 0.55, 0.5)], 100), null, "a gain that costs nothing is not a question");
  assert.equal(pickPush(now, [], 100), null);
  assert.equal(pickPush(now, [sail(40, 0.1, 0.5)], 0), null, "no pace to measure by");
});

test("the card says what the forecast says and what it costs, in plain words (Elena, 14 Nov)", () => {
  const c = pushCard("auto", 0.25, 0.97, sail(40, 0.42, 0.5));
  assert.equal(c.text, "At 50% power she'd pull ahead of the autopilot over the next 4 days, but the battery would drop from 97% to 42%.");
  assert.equal(c.push, "Push: 50% power");
  assert.equal(c.pushTitle, "The autopilot's route as planned now, faster, but it drains the battery. Ease off, or hand her back to the autopilot, before it runs low.");
  assert.equal(c.stay, "Stay on the autopilot (same as the ghost)");
  assert.equal(c.ago, "You pushed to 50% power 4 days ago");
  const mine = pushCard(95, 0.3, 0.7, sail(40, 0.2, 0.8));
  assert.equal(mine.text, "At 80% power she'd go faster than at your 30% over the next 4 days, but the battery would drop from 70% to 20%.");
  assert.equal(mine.push, "Push: 80% power");
  assert.equal(mine.stay, "Keep 30% power");
  assert.equal(mine.did, "pushed to 80% power");
  // Under 15% the motors stop: the forecast's "0%" is said as that (Rosa's feel write-up, 14 Nov).
  assert.equal(pushCard("auto", 0.25, 0.75, sail(40, 0.0, 0.8)).text, "At 80% power she'd pull ahead of the autopilot over the next 4 days, but the battery would drop from 75% to 15%, where her motors stop.");
});

test("the night call says \"night is coming\" only when it is, and the time otherwise", () => {
  assert.equal(nightOpener(0.3, 2), "The battery is at 30% and night is coming, with no sun to charge it.");
  assert.equal(nightOpener(0.3, 3), "The battery is at 30% and night is coming, with no sun to charge it.");
  assert.equal(nightOpener(0.54, 6), "The battery is at 54%, and it will be dark in about 6 hours, with no sun to charge it.");
});

test("the hand-back note, in whole fives of km", () => {
  assert.equal(handBackNote(61), "Navigator's note: for the next 4 days the forecast favours the autopilot over your order (about 60 km better against the ghost). To hand her back, open Orders.");
});

test("the night call's line: 35% at the autopilot's cruise, higher the harder she is pushed", () => {
  assert.equal(nightLine(0.25), 0.35);
  assert.equal(nightLine(0.1), 0.35);
  assert.ok(Math.abs(nightLine(0.5) - 0.55) < 1e-9);
  assert.equal(nightLine(1), 0.9);
});

test("after \"stay\" a push is asked again only when the offer is clearly better", () => {
  assert.equal(worthAskingAgain(0.3, null), true, "never turned one down");
  assert.equal(worthAskingAgain(0.4, 0.3), false, "about the same offer: not asked twice");
  assert.equal(worthAskingAgain(0.54, 0.3), false);
  assert.equal(worthAskingAgain(0.55, 0.3), true, "a quarter of a day better than the one turned down");
});

test("eased off for the night: the power goes back in the morning, unless you changed it (Nina, 14 Nov)", () => {
  const eased = { order: 95 as const, power: 0.5, dark: 20 };
  assert.equal(EASE_POWER, 0.1);
  assert.equal(morningPower(eased, 95, 0.1, SUNRISE_GHI, 31), 0.5, "morning: back to 50%");
  assert.equal(morningPower(eased, 95, 0.1, 300, 14), null, "the afternoon before the night is not morning");
  assert.equal(morningPower(eased, 95, 0.1, 0, 26), null, "still dark");
  assert.equal(morningPower(eased, 95, 0.3, 400, 31), null, "you set another power: yours stands");
  assert.equal(morningPower(eased, "auto", 0.1, 400, 31), null, "you changed the order: yours stands");
  assert.equal(morningPower(null, 95, 0.1, 400, 31), null, "never eased off");
});

test("handing her back after a push puts the panel's power back to what it was", () => {
  assert.equal(powerAfter("auto", 0.5, 0.25), 0.25, "the pushed 50% does not linger");
  assert.equal(powerAfter("auto", 0.4, null), 0.4, "no push: nothing to put back");
  assert.equal(powerAfter(95, 0.5, 0.25), 0.5, "an order of your own keeps the power asked for");
  assert.equal(powerAfter("finish", 0.1, 0.25), 0.1, "easing off for the night is still your order");
});

test("steering yourself with the autopilot forecast ahead: asked once, then a note every 4 days (playtest, 17 Dec)", () => {
  assert.equal(handBackSay(false, 200, -Infinity), "card", "the first time in a spell of your own orders the clock stops and asks");
  assert.equal(handBackSay(true, 224, 200), null, "a day later: nothing, she was asked");
  assert.equal(handBackSay(true, 200 + HAND_BACK_NOTE_GAP_H, 200), "note", "four days on: the note");
  const c = handBackCard(113, "your 100°");
  assert.match(c.text, /^She is still sailing your 100°, not on the autopilot\./);
  assert.match(c.text, /about 115 km better over the next 4 days\. Hand her back\?$/);
  assert.equal(c.back, "Hand her back to the autopilot (same as the ghost)");
  assert.equal(c.keep, "Keep your 100°");
});

test("a night that is read only at dusk still ends: 18 hours after dark the power comes back", () => {
  const eased = { order: "route" as const, power: 0.5, dark: 100 };
  assert.equal(morningPower(eased, "route", EASE_POWER, 0, 100 + NIGHT_OVER_H - 1), null, "still night, no sun read");
  assert.equal(morningPower(eased, "route", EASE_POWER, 0, 100 + NIGHT_OVER_H), 0.5, "a whole night has passed");
  assert.equal(morningPower(eased, "route", 0.3, 0, 100 + NIGHT_OVER_H), null, "a power of your own stands");
});

test("the morning after an eased night: the power goes back only if the battery has it", () => {
  assert.deepEqual(morningPlan("route", 0.8, 0.55, true), { order: "route", power: 0.8, text: "Morning: back to 80% power, as before the night." });
  const flat = morningPlan("route", 0.8, 0.04, true);
  assert.equal(flat.order, "auto");
  assert.equal(flat.text, "Morning: the battery is at 4%, too low for 80% power, so she is back on the autopilot.");
  const mine = morningPlan(95, 0.5, 0.2, false);
  assert.deepEqual([mine.order, mine.power], [95, 0.25], "a heading of your own is kept");
  assert.deepEqual([morningPlan("route", 0.5, 0.2, false).order, morningPlan("route", 0.5, 0.2, false).power], ["route", 0.25], "the route you chose yourself is kept too");
  assert.equal(morningPlan(95, 0.2, 0.1, false).power, 0.2, "a low power is no trouble");
});
