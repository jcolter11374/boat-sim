// Fishing waters round the Azores (new-player playtest, 18 Dec 2026). The simulator risks a boat
// being taken or snagged by fishing boats within 150 km of land (vessel/hazards.py), and a boat
// that has strayed south of the planned route is led straight through the islands: the playtest's
// bold player was "caught in fishing gear near the coast" on day 41.8 with no word of warning (the
// land stop is at 50 km). This asks before she gets there, with a way round
// (the simulator's order "clear": autonomy/helm.py AZORES_CLEAR_BOX).
// Notes: docs/qa/round-the-azores-2026-12.md.

export type LatLon = [number, number];

/** The islands, as points: each island's middle, and both ends of the long one. */
export const AZORES_ISLANDS: { name: string; at: LatLon }[] = [
  { name: "Corvo", at: [39.7, -31.11] },
  { name: "Flores", at: [39.45, -31.2] },
  { name: "Faial", at: [38.58, -28.7] },
  { name: "Pico", at: [38.47, -28.3] },
  { name: "São Jorge", at: [38.65, -28.05] },
  { name: "Graciosa", at: [39.05, -28.0] },
  { name: "Terceira", at: [38.72, -27.22] },
  { name: "São Miguel", at: [37.8, -25.8] },
  { name: "São Miguel", at: [37.78, -25.2] },
  { name: "Santa Maria", at: [36.97, -25.1] },
];
/** The simulator's fishing distance from land, km (hazards.py capture_near_land_km). */
export const FISHING_KM = 150;
/** An island is a point here, so the line counts as "in the fishing waters" this far from one:
 * the 150 km plus an island's half-length (São Jorge, the longest unsplit, is 54 km long). */
export const NEAR_KM = FISHING_KM + 30;
/** Ask when the fishing waters are this far ahead or less: about five days' sailing, time to go round. */
export const ISLANDS_LOOK_KM = 500;
/** Turned down, the card may come again after this many voyage hours. */
export const ISLANDS_AGAIN_H = 96;

const R = 6371;
const rad = Math.PI / 180;
function km(a: LatLon, b: LatLon): number {
  const h = Math.sin(((b[0] - a[0]) * rad) / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(((b[1] - a[1]) * rad) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
/** The point `d` km from `a` on compass bearing `deg`. */
export function along(a: LatLon, deg: number, d: number): LatLon {
  const la = a[0] * rad;
  const b = deg * rad;
  const la2 = Math.asin(Math.sin(la) * Math.cos(d / R) + Math.cos(la) * Math.sin(d / R) * Math.cos(b));
  const lo2 = a[1] * rad + Math.atan2(Math.sin(b) * Math.sin(d / R) * Math.cos(la), Math.cos(d / R) - Math.sin(la) * Math.sin(la2));
  return [la2 / rad, lo2 / rad];
}
function bearing(a: LatLon, b: LatLon): number {
  const y = Math.sin((b[1] - a[1]) * rad) * Math.cos(b[0] * rad);
  const x = Math.cos(a[0] * rad) * Math.sin(b[0] * rad) - Math.sin(a[0] * rad) * Math.cos(b[0] * rad) * Math.cos((b[1] - a[1]) * rad);
  return ((Math.atan2(y, x) / rad) + 360) % 360;
}
function nearest(p: LatLon): { name: string; km: number; at: LatLon } {
  let best = { name: "", km: Infinity, at: p };
  for (const i of AZORES_ISLANDS) {
    const d = km(p, i.at);
    if (d < best.km) best = { name: i.name, km: d, at: i.at };
  }
  return best;
}

/** Where her line runs into the fishing waters round the islands: how far ahead that is, the island
 * it is by and how close the line passes it. `to`: where she is making for (the finish, on the
 * autopilot or a route), or a compass heading of her own. null: the line stays clear for the next
 * ISLANDS_LOOK_KM, or she is in those waters already (too late to go round; the land stop speaks there). */
export function fishingAhead(here: LatLon, to: LatLon | number): { km: number; island: string; at: LatLon; passKm: number } | null {
  if (nearest(here).km < NEAR_KM) return null;
  const deg = typeof to === "number" ? to : bearing(here, to);
  const far = typeof to === "number" ? ISLANDS_LOOK_KM + 400 : Math.min(ISLANDS_LOOK_KM + 400, km(here, to));
  let enter: number | null = null;
  let pass = { name: "", km: Infinity, at: here };
  for (let d = 10; d <= far; d += 10) {
    const n = nearest(along(here, deg, d));
    if (enter === null) {
      if (d > ISLANDS_LOOK_KM) return null;
      if (n.km < NEAR_KM) enter = d;
    }
    if (enter !== null) {
      if (n.km < pass.km) pass = n;
      else if (n.km > NEAR_KM) break; // out the other side
    }
  }
  return enter === null ? null : { km: enter, island: pass.name, at: pass.at, passKm: pass.km };
}

/** Whether a compass heading takes her into (or keeps her in) the fishing waters within the next
 * ISLANDS_LOOK_KM: such a heading is not one for the navigator to offer. */
export function intoFishing(here: LatLon, deg: number): boolean {
  for (let d = 0; d <= ISLANDS_LOOK_KM; d += 10) if (nearest(along(here, deg, d)).km < NEAR_KM) return true;
  return false;
}

/** The card's words. */
export function islandsText(a: { km: number; island: string; passKm: number }, onAuto: boolean): string {
  const ahead = Math.max(50, Math.round(a.km / 50) * 50);
  const pass = Math.max(10, Math.round(a.passKm / 10) * 10);
  return (
    `Navigator's check: the Azores are ahead. ${onAuto ? "From where she is now the autopilot's line" : "Her course"} passes about ${pass} km from ${a.island}, and the waters within ${FISHING_KM} km of the islands, about ${ahead} km ahead, are worked by fishing boats. ` +
    `Their lines and nets can catch a small boat with nobody aboard, and that ends her voyage. Go round?`
  );
}
export const ISLANDS_ROUND = "Go round the islands: longer, but clear of the fishing boats";
export const ISLANDS_ROUND_TITLE = `The autopilot takes her round the island group, more than ${FISHING_KM} km off, on whichever side is shorter, then on to the same finish.`;
export const ISLANDS_KEEP_TITLE = "Carry on as you are, through the fishing waters";
/** The note once she has turned to go round. */
export const ISLANDS_NOTE = "She is going round the Azores, clear of the fishing boats. The autopilot has her; the ghost keeps to its own route.";
