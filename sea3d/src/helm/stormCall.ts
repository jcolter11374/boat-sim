// The storm call's options (Rosa's feel write-up, 14 Nov; Maya's pick 2): "turn away" is offered
// only when the forecast says it really is calmer. On 1 April 2020 every storm card asked "Hold
// course / Turn south-east / Slow down", and turning was no calmer (5.6 m against 5.4 m, and
// 145 km lost for 0.5 m less in a 9 m gale), so holding course won on every number shown and
// the card asked nothing. The price is the route check's own: 0.75 m of worst waves.
//
// Pure rules, no page: tests/stormCall.test.ts.

import type { Heading } from "./game";

/** Turning away is a choice only if its worst waves over the look are this much lower. */
export const DODGE_CALMER_M = 0.75;

/** One option of the storm card, with what the 4-day look says of it (null or missing: not known). */
export interface StormOpt {
  kind: "hold" | "dodge" | "slow";
  /** Worst waves on its line, m. */
  hs?: number | null;
  /** Knockdowns the forecast's seas would be expected to bring (the simulator's own rate, summed). */
  knock?: number | null;
  /** Lowest battery on its line, 0-1. */
  soc?: number | null;
}

/** An option is safer only if it is expected to save a whole knockdown, and three in ten of them. */
export const FEWER_KNOCKS = 1;
export const FEWER_KNOCKS_SHARE = 0.3;
/** "Slow down" is a battery choice only when holding course takes her this low and slowing keeps this much more. */
export const SLOW_SAVES_BELOW = 0.2;
export const SLOW_SAVES_SOC = 0.1;

const fewer = (hold: StormOpt, o: StormOpt): boolean =>
  hold.knock != null && o.knock != null && hold.knock - o.knock >= Math.max(FEWER_KNOCKS, FEWER_KNOCKS_SHARE * hold.knock);

/** Which of the storm card's options to keep (new-player playtest, 17 Dec 2026: "Slow down and ride
 * it out" showed the same worst waves as holding course and only a loss, because in the simulator a
 * knockdown comes from the sea she is in, not from her speed: a choice with nothing to choose).
 * - Holding course is always kept.
 * - Turning away is kept when its line is calmer (DODGE_CALMER_M) or is expected to save knockdowns;
 *   of several ways round, only the safest.
 * - Slowing down is kept when it is expected to save knockdowns (she stays out of the worst of it), or
 *   when holding course would take the battery under SLOW_SAVES_BELOW and slowing keeps SLOW_SAVES_SOC more.
 *   With no knockdown figure (an older simulator) it stays, as it always did.
 * No forecast at all: keep them all. */
export function stormKeep(opts: StormOpt[]): boolean[] {
  const hold = opts.find((o) => o.kind === "hold");
  if (!hold || opts.every((o) => o.hs == null)) return opts.map(() => true);
  const keep = opts.map((o) => {
    if (o.kind === "hold") return true;
    // Calmer water with more knockdowns expected in it is no way round.
    const worse = hold.knock != null && o.knock != null && o.knock > hold.knock;
    if (o.kind === "dodge") return o.hs == null || hold.hs == null || (hold.hs - o.hs >= DODGE_CALMER_M && !worse) || fewer(hold, o);
    if (hold.knock == null || o.knock == null) return true;
    const saves = hold.soc != null && o.soc != null && hold.soc < SLOW_SAVES_BELOW && o.soc - hold.soc >= SLOW_SAVES_SOC;
    return fewer(hold, o) || saves;
  });
  // Two ways round: the one with fewer knockdowns expected (failing that, the calmer one).
  const dodges = opts.map((o, i) => ({ o, i })).filter(({ o, i }) => o.kind === "dodge" && keep[i]);
  if (dodges.length > 1) {
    const cost = (o: StormOpt) => (o.knock ?? Infinity) * 10 + (o.hs ?? 0);
    const best = dodges.reduce((a, b) => (cost(b.o) < cost(a.o) ? b : a));
    for (const d of dodges) keep[d.i] = d.i === best.i;
  }
  return keep;
}

/** The risk beside a storm option, as a count the player can compare: "about 4 knockdowns expected". */
export function knockWords(k: number): string {
  if (k < 0.3) return "a knockdown is unlikely";
  if (k < 1.5) return "about 1 knockdown expected";
  return `about ${Math.round(k)} knockdowns expected`;
}

/** When only "hold course" is left there is nothing to ask: a note, and she holds course. */
export function stormNote(intro: string): string {
  return `${intro} The forecast shows no calmer way round, so she holds course.`;
}

// "Slow down and ride it out" ends when the blow has passed (#654). It used to leave the boat at
// 10% power for the rest of the crossing, with only a tooltip saying "turn them back up after the
// blow": in the live play-through of 21 Nov 2026 the Orders panel then read "about 583 days to go
// at that pace". Now the order and power from before the call come back once the weather has
// passed, as the night call's "ease off till sunrise" does in the morning (helm/powerCall.ts).

/** The power "slow down and ride it out" sets. */
export const SLOW_POWER = 0.1;

/** What to go back to after riding it out: the order and power from before, and the count of
 * orders given (`seq`) once the slow order was in. Any order after it moves the count on. */
export interface Slowed {
  order: Heading;
  power: number;
  seq: number;
}

/** Once the blow has passed: the order and power to go back to, or null to leave things alone.
 * She goes back only if the slow order is still the last order given (`seq`: the count of orders
 * now). Any order since then (a new heading, more or less power, another card's choice) stands.
 * Counted, not compared by value: the night call's "ease off" is 10% power too, and the two must
 * not take each other's 10% for their own (review of #656). */
export function afterBlow(slowed: Slowed | null, seq: number): { order: Heading; power: number } | null {
  return slowed && slowed.seq === seq ? { order: slowed.order, power: slowed.power } : null;
}

/** The "it has passed" note's last sentence when the power comes back, or (turned: after a dodge) the course. */
export function backWords(back: { order: Heading; power: number }, turned = false): string {
  if (back.order === "auto") return "She's back on the autopilot, as before.";
  return turned ? "She's back on her course from before." : `Back to ${Math.round(back.power * 100)}% power, as before.`;
}
