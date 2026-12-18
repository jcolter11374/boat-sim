// The forecast line under each option of a "Your call" card (new-player playtest, 17 Dec 2026).
// It used to give each option's change against the ghost ("about 330 km lost to the ghost"), which
// charged the option with whatever the ghost's own weather was doing somewhere else: "Stay on the
// autopilot (same as the ghost)" read as a 330 km loss, and a cautious player could not tell which
// option was the better one. Now the options are set against each other: the one that changes
// nothing says how far she is forecast to get, and each other option says how much further or less
// far than that. Pure words, no page: tests/stakes.test.ts.

/** The option the others are measured against: the one that keeps things as they are, failing that
 * the autopilot's, failing that the last. */
export function baseOption(opts: { keep?: boolean; auto?: boolean }[]): number {
  const keep = opts.findIndex((o) => o.keep);
  if (keep >= 0) return keep;
  const auto = opts.findIndex((o) => o.auto);
  return auto >= 0 ? auto : opts.length - 1;
}

const five = (km: number): string => (Math.max(5, Math.round(Math.abs(km) / 5) * 5)).toLocaleString("en-US");

/** km: what each option is forecast to make towards the finish over the look; base: baseOption();
 * kmPerDay: the ghost's pace, so "about the same" is under a quarter of a day. */
export function stakeWords(km: number[], base: number, i: number, kmPerDay: number): string {
  if (i === base) return km[i] < 0 ? `about ${five(km[i])} km pushed back from the finish` : `about ${five(km[i])} km towards the finish`;
  const d = km[i] - km[base];
  if (kmPerDay > 1 ? Math.abs(d) / kmPerDay < 0.25 : Math.abs(d) < 25) return `about as far as option ${base + 1}`;
  return `about ${five(d)} km ${d > 0 ? "further" : "less far"} than option ${base + 1}`;
}
