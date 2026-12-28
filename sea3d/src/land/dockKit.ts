// A marina pontoon's fittings at the berth where she comes alongside (Cascais, after a crossing).
// The town file gives only the pontoon's outline, which the town draws as a bare deck. This
// stands a model on it: floats, planking, the posts a pontoon rides on, cleats, a power pedestal,
// a life ring, a ladder and fenders. The model is a Sculta script (blender/dock_kit.sculta, built
// by tools/build_boats.sh into models/dock_kit.glb). Without that file the deck stays bare, as it
// was. Display only.
import * as THREE from "three";
import { gltfLoader } from "../gltf";

export const DOCK_KIT_FILE = "dock_kit.glb";

/** Where the kit goes on a pier: the point of its centre line nearest the berth (town frame, m), and the turn about the vertical (radians) that lays the model along it with its +y side (the model's -z once exported) towards the berth. */
export interface KitSpot {
  x: number;
  z: number;
  turn: number;
  /** How far the berth is from the centre line (m). */
  off: number;
}

/**
 * Lay the kit along a pier given as a ring of corners (a long thin quadrilateral, as the town
 * files have pontoons), level with a berth at (bx, bz). Null when the ring is not a long strip.
 */
export function kitSpot(ring: [number, number][], bx: number, bz: number): KitSpot | null {
  if (ring.length !== 4) return null;
  // The two shortest edges are the ends; the centre line joins their middles.
  const edges = ring.map((a, i) => ({ a, b: ring[(i + 1) % 4], m: Math.hypot(ring[(i + 1) % 4][0] - a[0], ring[(i + 1) % 4][1] - a[1]) })).sort((e, f) => e.m - f.m);
  const [e0, e1] = edges;
  const p = [(e0.a[0] + e0.b[0]) / 2, (e0.a[1] + e0.b[1]) / 2];
  const q = [(e1.a[0] + e1.b[0]) / 2, (e1.a[1] + e1.b[1]) / 2];
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
  if (len < 4 * e1.m) return null;
  let ux = (q[0] - p[0]) / len;
  let uz = (q[1] - p[1]) / len;
  const k = THREE.MathUtils.clamp((bx - p[0]) * ux + (bz - p[1]) * uz, 0, len);
  const x = p[0] + k * ux;
  const z = p[1] + k * uz;
  // Turning the model by t about the vertical sends its x axis to (cos t, -sin t) in (east, south)
  // and its z axis to (sin t, cos t). With its x axis along the pier (ux, uz), her side (the
  // model's -z) points along (uz, -ux): pick the way along the pier that turns it to the berth.
  if (uz * (bx - x) - ux * (bz - z) < 0) [ux, uz] = [-ux, -uz];
  return { x, z, turn: Math.atan2(-uz, ux), off: Math.hypot(bx - x, bz - z) };
}

/** Fetch the kit and stand it on the pier nearest the berth. Resolves to the model, or null when the file is not on this copy of the site. */
export async function loadDockKit(piers: [number, number][][], bx: number, bz: number, base = "./models"): Promise<THREE.Group | null> {
  let best: KitSpot | null = null;
  for (const ring of piers) {
    const s = kitSpot(ring, bx, bz);
    if (s && (!best || s.off < best.off)) best = s;
  }
  if (!best || best.off > 8) return null;
  try {
    const model = (await gltfLoader().loadAsync(`${base}/${DOCK_KIT_FILE}`)).scene;
    model.name = "dock-kit";
    model.position.set(best.x, 0, best.z);
    model.rotation.y = best.turn;
    return model;
  } catch {
    return null;
  }
}
