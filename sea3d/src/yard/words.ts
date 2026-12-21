// The Boatyard in a player's words (audit item 10; Milo and Ines, 12 Nov). The data
// files keep the team's own shorthand ("GUESS" marks an estimate in the code and
// in Theo's slot table); this is what a player reads.
import type { Catalog } from "./design";

/** An option's name without "(as built)": the "As built" badge already says it. */
export function optionName(n: string): string {
  return n
    .replace(/\s*\(as built\)/gi, "")
    .replace(/,\s*as built\)/gi, ")")
    .trim();
}

/** A description or basis line with the team's shorthand turned into plain words. */
export function playerWords(s: string): string {
  return s
    .replace(/\bthe v4 kayak as modelled\b/gi, "As on our kayak.")
    .replace(/\bGUESSes\b/g, "estimates")
    .replace(/\(GUESS\)/g, "(our estimate)")
    .replace(/\ba GUESS\b/g, "our estimate")
    .replace(/\bGUESS\b/g, "estimate")
    .replace(/^As on our kayak\.\.$/, "As on our kayak.");
}

/** A part's description as a sentence (Milo): the badge already says "Planned", the
 *  team's notes start in lower case and join with semicolons. */
export function sentence(s: string): string {
  let t = playerWords(s)
    .replace(/^Planned\.\s*/, "")
    .replace(/\bRandolph's Rev B\b/g, "the Randolph team's Rev B")
    .replace(/; (no motors|motors hold)/g, (_, w: string) => `. ${w[0].toUpperCase()}${w.slice(1)}`)
    .trim();
  if (!t) return t;
  t = t[0].toUpperCase() + t.slice(1);
  return /[.!?)]$/.test(t) ? t : `${t}.`;
}

/** One line for a row, the detail behind its "i" (Ines, 12 Nov): the kayak's wing options. */
const ROW_COPY: Record<string, { d: string; more: string }> = {
  "drive/wing-sail": { d: "A rigid wing and no motors, so it tacks upwind.", more: "Scaled from the Randolph team's Rev B. Size, weight and breakage are our estimates." },
  "drive/hybrid": { d: "A rigid wing, with the motors holding course upwind.", more: "Scaled from the Randolph team's Rev B. Size, weight and breakage are our estimates." },
};

/** Part names a newcomer can read (new-player playtest, 17 Dec 2026: "Pixhawk plus a separate safe-mode
 *  box", "em-trak B921, Class B" told a first-time player nothing). The parts catalog is the team's real
 *  shopping list and keeps its makes and models; the Boatyard shows what the part is and does, and the
 *  make moves behind the "i". Keyed by slot and option id, and used only where the catalog's own name is
 *  the one given here (`was`), so another boat's part under the same id is left alone. */
const PLAIN_PARTS: Record<string, { was: string; n: string; d?: string }> = {
  "thr/two-t200": { was: "Two Blue Robotics T200", n: "Two motors" },
  "thr/one-t200": { was: "One T200", n: "One motor", d: "Steers with the rudder only, and has no spare." },
  "thr/two-t500": { was: "Two Blue Robotics T500", n: "Two bigger motors" },
  "sol/solar-250": { was: "250 W: 2 × 100 W + 50 W", n: "250 W: two large panels and a small one" },
  "sol/solar-200": { was: "200 W: 2 × 100 W", n: "200 W: two large panels", d: "Two panels, and about 0.2 km/h slower." },
  "sol/solar-300": { was: "300 W: 3 × 100 W", n: "300 W: three large panels" },
  "bat/two-50ah": { was: "Two 12 V 50 Ah LiFePO4", n: "Two batteries", d: "1,280 Wh, in two separate batteries." },
  "bat/one-50ah": { was: "One 12 V 50 Ah", n: "One battery", d: "640 Wh, in a single battery." },
  "bat/two-100ah": { was: "Two 12 V 100 Ah", n: "Two big batteries" },
  "mppt/two-mppt": { was: "Two Victron MPPT 75/15", n: "Two chargers", d: "One for each battery." },
  "mppt/one-mppt": { was: "One Victron MPPT 75/15", n: "One charger", d: "One charger for everything, so one failure stops all charging." },
  "brain/two-box": { was: "Pixhawk plus a separate safe-mode box", n: "Main computer and a backup", d: "Two boxes: if the main computer dies, the backup steers east-north-east, towards Europe." },
  "brain/one-box": { was: "Pixhawk only", n: "Main computer only", d: "One box: if it dies, the boat drifts." },
  "sat/rockblock-9603n": { was: "RockBLOCK 9603N (Iridium)", n: "Two-way satellite radio", d: "Sends a daily report home and receives course changes." },
  "beacon/smartone-solar": { was: "Globalstar SmartOne Solar", n: "Solar-powered tracker", d: "Has its own solar cell and sends her position every 6 hours, even if the main electronics have failed." },
  "beacon/none": { was: "None", n: "None", d: "If the satellite radio goes quiet, nobody knows where the boat is. Under race rules, more than 10 days silent disqualifies her." },
  "ais/emtrak-b921": { was: "em-trak B921, Class B", n: "Position transmitter", d: "Broadcasts her position, so ships see the boat on their screens. Uses 1.6 W." },
  "ais/dy-ait1500": { was: "Digital Yacht AIT1500, Class B", n: "Position transmitter, another make", d: "The same job, at under 2 W." },
  "ais/none": { was: "None", n: "None", d: "Saves power, but roughly doubles the chance of being hit by a ship." },
  "radar/echomax-230br": { was: "Echomax 230BR", n: "Radar reflector", d: "Makes her show up on ships' radar." },
  "radar/davis-echomaster": { was: "Davis Echomaster", n: "Radar reflector, another make", d: "The same job, if it fits inside the dome." },
  "light/hella-naviled-360": { was: "Hella NaviLED 360", n: "White light, seen from all round" , d: "On only at night." },
  "lead/lead-50-new": { was: "50 kg of new lead ingots", n: "50 kg of new lead", d: "The planned weight. It turns her back upright from upside down." },
  "lead/lead-40": { was: "40 kg bulb", n: "40 kg of lead", d: "A lighter boat, but she rights herself more slowly. Needs a fresh check that she still comes back up." },
  "paint/micron-csc": { was: "Interlux Micron CSC", n: "Weed-proof paint", d: "Keeps weed and barnacles off the hull." },
  "spares/spares-full": { was: "Thruster, servo and Pixhawk", n: "Motor, rudder motor and main computer" },
  "spares/spares-no-pixhawk": { was: "Thruster and servo", n: "Motor and rudder motor", d: "No spare main computer; it gets 8 weeks of bench running first." },
};

/** Slot names in the same plain words. Only where the catalog's own name is the one given (`was`). */
const PLAIN_SLOTS: Record<string, { was: string; n: string }> = {
  thr: { was: "Thrusters", n: "Motors" },
  mppt: { was: "Solar charge controllers", n: "Solar chargers" },
  brain: { was: "Autopilot", n: "Autopilot computer" },
  sat: { was: "Satellite modem (two-way)", n: "Satellite radio (calls home)" },
  beacon: { was: "Backup beacon", n: "Backup tracker" },
  ais: { was: "AIS (shows the boat to ships)", n: "Ship transmitter (shows the boat to ships)" },
  light: { was: "Navigation light", n: "Night light (shows her to ships)" },
  paint: { was: "Antifouling paint", n: "Bottom paint (keeps weed off)" },
};

/** The tables, for the test that checks each entry still matches the catalog it renames. */
export const PLAIN_NAMES = { parts: PLAIN_PARTS, slots: PLAIN_SLOTS };

/** A part in plain words, with its make behind the "i" (`more`). Returns null when there is nothing to change. */
export function plainPart(slotId: string, optId: string, name: string): { n: string; d?: string; make: string | null } | null {
  const p = PLAIN_PARTS[`${slotId}/${optId}`];
  if (!p || p.was !== name) return null;
  // Solar panels and lead: the catalog's name is a size, not a make, and the plain name already says it.
  const sizeOnly = slotId === "sol" || slotId === "lead";
  return { n: p.n, d: p.d, make: p.n === name || name === "None" || sizeOnly ? null : `The part: ${name}.` };
}

/** A slot's name in plain words. */
export function plainSlot(slotId: string, name: string): string {
  const s = PLAIN_SLOTS[slotId];
  return s && s.was === name ? s.n : name;
}

/** The catalog as a player reads it: every option's name and description tidied. */
export function tidyCatalog(c: Catalog): Catalog {
  return {
    ...c,
    slots: c.slots.map((s) => ({
      ...s,
      name: plainSlot(s.id, s.name),
      opts: s.opts.map((o) => {
        const row = ROW_COPY[`${s.id}/${o.id}`];
        const plain = plainPart(s.id, o.id, optionName(o.n));
        const detail = row?.more ?? (o.more ? playerWords(o.more) : undefined);
        const more = [plain?.make, detail].filter(Boolean).join(" ") || undefined;
        return { ...o, n: plain?.n ?? optionName(o.n), d: row?.d ?? plain?.d ?? (o.d ? sentence(o.d) : o.d), ...(more ? { more } : {}) };
      }),
    })),
  };
}
