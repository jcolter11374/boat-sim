// The simple sailing view's words (helm/calm.ts; design review, 25 Dec 2026).
import assert from "node:assert/strict";
import { tipWords } from "../src/helm/guide";
import { batteryWords, boatWords, leadState, leadWords, ordersButton, passage, quietNote, seaWord, seaWords, wantsDetails } from "../src/helm/calm";

// The sea in one word, by wave height.
assert.equal(seaWord(0.2), "Calm");
assert.equal(seaWord(0.9), "Gentle");
assert.equal(seaWord(1.7), "Moderate");
assert.equal(seaWord(3.1), "Rough");
assert.equal(seaWord(5.9), "Very rough"); // the "calm start" day's worst (playtest, 17 Dec) is not called calm here
assert.equal(seaWord(8), "Storm");
assert.equal(seaWords(1.7), "Moderate, 1.7 m waves");
assert.equal(seaWords(null), "–");

// Against the autopilot's boat: plain words, no plus or minus sign.
assert.equal(leadWords(65.2), "65 km ahead of the autopilot");
assert.equal(leadWords(-1204), "1,204 km behind the autopilot");
assert.equal(leadWords(0.4), "Level with the autopilot");
assert.equal(leadWords(-30, true), "About 30 km behind the autopilot");
assert.equal(leadState(65), "ahead");
assert.equal(leadState(-65), "behind");
assert.equal(leadState(-0.2), "level");

// The boat: all well, the one thing, or how many.
const ok = [{ key: "motor_port", name: "Left motor", bad: false }, { key: "entangled", name: "No snags", bad: false }];
assert.equal(boatWords(ok), "Everything working");
assert.equal(boatWords([{ ...ok[0], bad: true }, ok[1]]), "Left motor: not working");
assert.equal(boatWords([ok[0], { key: "entangled", name: "Snagged", bad: true }]), "Snagged on something");
assert.equal(boatWords(ok.map((p) => ({ ...p, bad: true }))), "2 things not working");

// Along the line: 0 at the start, 1 at the finish, never outside.
assert.equal(passage(5256, 5256), 0);
assert.equal(passage(0, 5256), 1);
assert.ok(Math.abs(passage(4780, 5256) - 0.0906) < 0.001);
assert.equal(passage(6000, 5256), 0); // blown back past the start
assert.equal(passage(100, 0), 0);

assert.equal(batteryWords(67.6), "68%");
assert.equal(batteryWords(null), "–");

// "More" is remembered; the address can say for one visit.
assert.equal(wantsDetails("", null), false);
assert.equal(wantsDetails("", "1"), true);
assert.equal(wantsDetails("?hud=simple", "1"), false);
assert.equal(wantsDetails("?sail&hud=full", null), true);

// The steering tip points at what is on the screen: Steer on the bar, not the hidden Orders tab.
assert.match(tipWords("steer", true, true).body, /^Press Steer, at the bottom/);
assert.match(tipWords("steer", false, true).body, /Steer, at the bottom, has the button/);
assert.match(tipWords("steer", false).body, /The Orders panel on the left has the button/);

console.log("calm: ok");

// What the simple view keeps to the log, and the name of the button to her orders.
assert.equal(quietNote("Knocked flat by a breaking wave, waves 5.0 m", "Ghost · Day 8.4"), true);
assert.equal(quietNote("Knocked flat by a breaking wave, waves 5.0 m", "You and the ghost · Day 8.4"), false);
assert.equal(quietNote("Crossed the race's starting line", "Ghost · Day 9.7"), false);
assert.equal(quietNote("The battery is down to 53%.", "Day 2.9"), true);
assert.equal(ordersButton("your order stands. Change it in Orders.", true), "your order stands. Change it with Steer.");
assert.equal(ordersButton("Want to? Open Orders.", true), "Want to? Press Steer.");
assert.equal(ordersButton("To hand her back, open Orders.", true), "To hand her back, press Steer.");
assert.equal(ordersButton("Want to? Open Orders.", false), "Want to? Open Orders.");
assert.equal(quietNote("The battery is low: 20% left.", "Day 2.9"), false); // the reserve is told
