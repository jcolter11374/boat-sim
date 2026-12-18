// The sprint for the line (December 2026: "more decisions in a quiet crossing").
//
// A cautious crossing had three "Your call" cards in 54 days and none in its last weeks: she simply
// arrived. The end of a crossing has a real decision in it, and it is the same one for every motor
// boat on every launch day: from here the battery only has to last to the line, so how hard do you
// push? Measured on our kayak over six launch days of 2020 (scripts/qa/sprint_for_the_line.py,
// docs/qa/sprint-for-the-line-2026-12.md):
//
//   * From 300 km out, 50% power reached the line 7 to 23 hours sooner than the autopilot on five
//     days and 19 hours later on one; 80% was slower than the autopilot on five days of six, by up
//     to 4.7 days, because the battery ran flat and she drifted until the sun charged it.
//   * From 60 km out, 80% reached the line 4 to 16 hours sooner on all three days tried; 100% did
//     on all three too, but ran flat within sight of the line on one.
//
// So it is asked twice: once for the last stretch, once for the last day, each with two power
// levels and "carry on", and each option carries the forecast's time to the line and its battery
// low point. The numbers on the card are the simulator sailing a copy of her in the forecast as
// issued (Game.outlook), never the truth.
//
// Pure rules and words, no page: tests/sprint.test.ts.

import type { Preview } from "./game";

export type SprintStage = "stretch" | "day";

/** km to the finish at which each stage is first asked. GUESS, from the six days above. */
export const SPRINT_STRETCH_KM = 300;
export const SPRINT_DAY_KM = 60;
/** The last stretch is not asked any more once she is this close (the last-day card is near). */
export const SPRINT_STRETCH_UNTIL_KM = 120;
/** ... and the last day not under this: there is nothing left to gain. */
export const SPRINT_DAY_UNTIL_KM = 15;
/** The power levels each stage offers, as shares of full drive power. */
export const SPRINT_LEVELS: Record<SprintStage, readonly number[]> = { stretch: [0.5, 0.8], day: [0.8, 1.0] };
/** Not asked under this charge: there is nothing to spend. GUESS. */
export const SPRINT_MIN_SOC = 0.3;
/** A level is "more power" only if it is this much above the power she has now. */
const SPRINT_STEP = 0.05;
/** The quiet hours each stage wants after the last card (the usual gap is 48: too long this near the line). */
export const SPRINT_GAP_H: Record<SprintStage, number> = { stretch: 12, day: 3 };

/** Which stage is due, if any. asked: the stages already put this voyage. */
export function sprintDue(kmToFinish: number, asked: { stretch: boolean; day: boolean }, soc: number, motors: boolean): SprintStage | null {
  if (!motors || soc < SPRINT_MIN_SOC) return null;
  if (!asked.day && kmToFinish <= SPRINT_DAY_KM && kmToFinish > SPRINT_DAY_UNTIL_KM) return "day";
  if (!asked.stretch && kmToFinish <= SPRINT_STRETCH_KM && kmToFinish > SPRINT_STRETCH_UNTIL_KM) return "stretch";
  return null;
}

/** The levels to offer: those clearly above the power in force (0 on the autopilot, whose own
 * cruise is below every level). Empty: she is already flat out, so there is nothing to ask. */
export function sprintLevels(stage: SprintStage, power: number): number[] {
  return SPRINT_LEVELS[stage].filter((p) => p >= power + SPRINT_STEP);
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const km10 = (km: number) => (km >= 100 ? Math.round(km / 10) * 10 : Math.max(5, Math.round(km / 5) * 5)).toLocaleString("en-US");

/** "2 days 9 hours", "14 hours". */
export function spanWords(hours: number): string {
  const h = Math.max(1, Math.round(hours));
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"}`;
  const d = Math.floor(h / 24);
  const r = h % 24;
  return `${d} day${d === 1 ? "" : "s"}${r ? ` ${r} hour${r === 1 ? "" : "s"}` : ""}`;
}

/** The ghost: still sailing, across the line, or out of it (lost, aground). */
export type GhostState = "at_sea" | "finished" | "out";
/** Where the ghost is, in a clause. */
function ghostWords(leadKm: number, ghost: GhostState): string {
  if (ghost === "finished") return "the ghost has already finished";
  if (ghost === "out") return "the ghost is out of the race";
  const n = Math.round(Math.abs(leadKm));
  if (n < 3) return "the ghost is level with you";
  return `the ghost is ${n.toLocaleString("en-US")} km ${leadKm > 0 ? "behind" : "ahead"}`;
}

/** The card's words. keep: the option that changes nothing, in the card's words. */
/** steering: she holds a heading of her own, not a route. */
export function sprintCard(stage: SprintStage, kmToFinish: number, leadKm: number, ghost: GhostState, levels: number[], keep: string, steering = false): { text: string; labels: string[]; title: string; keep: string } {
  // Short on purpose: with three options under it the card must fit a 720 px high window.
  const open = `${stage === "stretch" ? "The last stretch" : "The last day"}: ${km10(kmToFinish)} km to the finish line, and ${ghostWords(leadKm, ghost)}.`;
  return {
    text: `${open} The battery only has to last to the line now, but run it flat and she stops until the sun charges it.`,
    labels: levels.map((p) => (p >= 0.995 ? "Flat out: 100% power" : `Sprint: ${pct(p)} power`)),
    title: steering ? "More power to the motors, on the heading she holds now" : "More power to the motors, on the same route, to the finish line",
    keep,
  };
}

/** Under this the forecast's battery low point is said as "runs flat" (the motors stop at 15% to keep
 * the radio going, autonomy/safemode.py; in the measured sprints she then sat at 0 to 15% and drifted). */
export const SPRINT_FLAT_SOC = 0.15;

/** The forecast line under an option: when it crosses the line, or how far it gets if it doesn't
 * within the look, and what it does to the battery. lookDays: how far the forecast looks. */
export function sprintStake(p: Pick<Preview, "hours" | "km" | "outcome" | "soc_min">, kmToFinish: number, lookDays: number): string {
  const battery = p.soc_min == null ? "" : p.soc_min < SPRINT_FLAT_SOC ? " · battery runs flat" : ` · battery down to ${pct(p.soc_min)}`;
  if (p.outcome === "arrived") return `Forecast: at the line in ${spanWords(p.hours)}${battery}`;
  if (p.outcome !== "at_sea") return `Forecast: ${p.outcome.replace(/_/g, " ")}`;
  const made = Math.max(0, Math.round(p.km / 5) * 5);
  return `Forecast: not there in ${lookDays} days (${made.toLocaleString("en-US")} of ${km10(kmToFinish)} km)${battery}`;
}

/** Near the line the clock's runs of the simulator are kept short (hours), so a fast clock does not
 * step over the last day's card: at a day a second a run is 24 hours, about 90 km for our kayak, and
 * the card's window is 45 km wide. */
export const SPRINT_RUN_H = 6;
export const SPRINT_SHORT_RUNS_KM = 160;
/** Only while the last day's card can still come (not yet put, battery to spend, not at the line). */
export function sprintRunCap(kmToFinish: number, askedDay: boolean, soc: number): number | null {
  return !askedDay && soc >= SPRINT_MIN_SOC && kmToFinish <= SPRINT_SHORT_RUNS_KM && kmToFinish > SPRINT_DAY_UNTIL_KM ? SPRINT_RUN_H : null;
}
