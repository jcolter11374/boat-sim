/**
 * The simple sailing view (design review, 25 Dec 2026; John: "It feels a bit of a mess", "the game
 * seems confusing and hard").
 *
 * The crossing used to put about 25 readouts and buttons on the sea at the same loudness: a heading
 * in degrees, knots, nine small equipment icons, six time buttons, a chart, two tabs. This view
 * answers three questions and nothing else:
 *
 *   where is she      one line from the Chesapeake Bay to Portugal, the day, the distance left,
 *                     and how far she is ahead of the autopilot's boat or behind it;
 *   is she all right  the battery, the sea and the boat, in plain words;
 *   what can I do     pause, three speeds (Real time first, as on every speed bar), skip ahead,
 *                     steer, the map, and "More", which brings back every instrument as before.
 *
 * Nothing is taken out of the game: the instrument strip, the small chart, the Orders tab and the
 * key hint are hidden by this view, and "More" shows them again (remembered in this browser). The
 * buttons here press the old ones, so the clock, the keys and the saved voyage work exactly as before.
 *
 * It is on for a plain crossing in a motor boat that you steer. Watching, racing, practice, a
 * weather challenge, steering by satellite and the sailing yachts keep the full instruments for now.
 */

/** A part as the equipment cell knows it (replay/equipment.ts). */
export interface CalmPart { key: string; name: string; bad: boolean }

/** The sea in one word, from the height of the waves (m). */
export function seaWord(hs: number): string {
  if (hs < 0.5) return "Calm";
  if (hs < 1.25) return "Gentle";
  if (hs < 2.5) return "Moderate";
  if (hs < 4) return "Rough";
  if (hs < 6) return "Very rough";
  return "Storm";
}
/** "Moderate, 1.7 m waves"; a dash while the sea is not known yet. */
export function seaWords(hs: number | null | undefined): string {
  return hs == null || !Number.isFinite(hs) ? "–" : `${seaWord(hs)}, ${hs.toFixed(1)} m waves`;
}

/** How she stands against the autopilot's boat. lead: km ahead (behind when negative); guess: base's estimate. */
export function leadWords(lead: number, guess = false): string {
  const km = Math.round(Math.abs(lead));
  if (km < 1) return "Level with the autopilot";
  return `${guess ? "About " : ""}${km.toLocaleString("en-US")} km ${lead > 0 ? "ahead of" : "behind"} the autopilot`;
}
export function leadState(lead: number): "ahead" | "behind" | "level" {
  return Math.round(Math.abs(lead)) < 1 ? "level" : lead > 0 ? "ahead" : "behind";
}

/** The boat in a few words: everything working, the one thing that isn't, or how many. */
export function boatWords(parts: CalmPart[]): string {
  const bad = parts.filter((p) => p.bad);
  if (!bad.length) return "Everything working";
  if (bad.length > 1) return `${bad.length} things not working`;
  const p = bad[0];
  return p.key === "entangled" ? "Snagged on something" : `${p.name}: not working`;
}

/** Notes the simple view keeps to the log on the map: news of the ghost being knocked about, and the battery level,
 *  which stands in the band. Neither asks anything of the player (a new player's run, 25 Dec 2026: 12 of 34 notes). */
export function quietNote(text: string, when: string): boolean {
  return (/^Ghost\b/.test(when) && /^Knocked flat/.test(text)) || /^The battery is down to \d+%\.$/.test(text);
}

/** The way to her orders, as the button on the screen now says it. */
export function ordersButton(text: string, simple: boolean): string {
  return simple ? text.replace(/\b(in|Open|open) Orders\b/g, (_, w: string) => (w === "in" ? "with Steer" : `${w === "Open" ? "P" : "p"}ress Steer`)) : text;
}

/** How far along the line she is, 0 at the start to 1 at the finish. */
export function passage(toGo: number, total: number): number {
  if (!(total > 0) || !Number.isFinite(toGo)) return 0;
  return Math.min(1, Math.max(0, 1 - toGo / total));
}

/** "68%"; a dash when it is not known. */
export function batteryWords(pct: number | null | undefined): string {
  return pct == null || !Number.isFinite(pct) ? "–" : `${Math.round(pct)}%`;
}

export const DETAILS_KEY = "boatsim.helm.details";
/** Whether this browser asked for every instrument ("More"). ?hud=full and ?hud=simple say so for one visit. */
export function wantsDetails(search: string, stored: string | null): boolean {
  const q = new URLSearchParams(search).get("hud");
  if (q === "full") return true;
  if (q === "simple") return false;
  return stored === "1";
}

// ---- the page ----

const el = (id: string): HTMLElement | null => (typeof document === "undefined" ? null : document.getElementById(id));
const put = (id: string, words: string): void => {
  const e = el(id);
  if (e && e.textContent !== words) e.textContent = words;
};

export interface CalmData {
  /** km to the finish, and the crossing's whole length */
  toGo?: number;
  total?: number;
  /** km ahead of the autopilot's boat (behind when negative); undefined when there is none */
  lead?: number;
  guess?: boolean;
  /** battery, percent */
  battery?: number | null;
  /** wave height, m */
  waves?: number | null;
}

/** Draw what the picture has reached (called with each status, as the strip is). */
export function showCalm(d: CalmData): void {
  if (d.toGo !== undefined) {
    put("ct-togo", `${d.guess ? "about " : ""}${Math.round(d.toGo).toLocaleString("en-US")} km to go`);
    if (d.total !== undefined && d.total > 0) {
      const at = passage(d.toGo, d.total);
      const fill = el("ct-fill");
      const boat = el("ct-boat");
      if (fill) fill.style.width = `${(100 * at).toFixed(2)}%`;
      if (boat) boat.style.left = `${(100 * at).toFixed(2)}%`;
      const ghost = el("ct-ghost");
      if (ghost) {
        ghost.hidden = d.lead === undefined;
        if (d.lead !== undefined) ghost.style.left = `${(100 * passage(d.toGo + d.lead, d.total)).toFixed(2)}%`;
      }
      el("ct-line")?.setAttribute("aria-label", `${Math.round(100 * at)}% of the way from the Chesapeake Bay to Portugal`);
    }
  }
  const lead = el("ct-lead");
  if (lead) {
    lead.hidden = d.lead === undefined;
    if (d.lead !== undefined) {
      put("ct-lead", leadWords(d.lead, d.guess));
      lead.dataset.state = leadState(d.lead);
    }
  }
  if (d.battery !== undefined) {
    put("ct-bat", batteryWords(d.battery));
    const b = el("ct-bat");
    if (b) b.dataset.state = d.battery == null ? "" : d.battery < 15 ? "bad" : d.battery < 35 ? "warn" : "";
  }
  if (d.waves !== undefined) put("ct-sea", seaWords(d.waves));
}
/** The day, with the picture, every frame it changes. */
export function showCalmDay(day: string): void {
  put("ct-day", day);
}
/** The boat's parts at the shown hour. */
let partsKey = "";
export function showCalmBoat(parts: CalmPart[]): void {
  const key = parts.map((p) => (p.bad ? p.key : "")).join("|");
  if (key === partsKey) return;
  partsKey = key;
  put("ct-boatok", boatWords(parts));
  const b = el("ct-boatok");
  if (b) b.dataset.state = parts.some((p) => p.bad) ? "bad" : "";
}

/** Whether "More" is on: every instrument shown. */
export function setDetails(on: boolean, remember = true): void {
  document.body.classList.toggle("details", on);
  if (remember)
    try {
      if (on) localStorage.setItem(DETAILS_KEY, "1");
      else localStorage.removeItem(DETAILS_KEY);
    } catch {
      /* private mode: for this visit only */
    }
  // The strip measures itself and the chart draws to its box: both were hidden, so tell them.
  window.dispatchEvent(new Event("resize"));
}

/**
 * Wire the view's buttons to the ones they stand for, and keep its speed buttons in step with the
 * old speed bar (pressed, paused, gone when the voyage is over). Call once, when the page is built.
 */
export function initCalm(hooks: { steer: () => void; map: () => void }): void {
  const bar = el("timebar");
  const mine = Array.from(document.querySelectorAll<HTMLButtonElement>("#calm-bar .cb-rate"));
  const theirs = (rate: string | undefined): HTMLButtonElement | null => document.querySelector(`#timebar .rate[data-rate="${rate}"]`);
  for (const b of mine) b.addEventListener("click", () => theirs(b.dataset.rate)?.click());
  const pause = el("cb-pause");
  pause?.addEventListener("click", () => el("t-pause")?.click());
  const sync = (): void => {
    const p = el("t-pause");
    if (pause && p) {
      const paused = p.getAttribute("aria-pressed") === "true";
      pause.classList.toggle("paused", paused); // the label says which it is: no "pressed" on top of it
      pause.title = p.title;
      pause.setAttribute("aria-label", paused ? "Carry on" : "Pause");
    }
    for (const b of mine) b.setAttribute("aria-pressed", theirs(b.dataset.rate)?.getAttribute("aria-pressed") ?? "false");
    // An hour a second has no button here (a crossing's first hours run at it, and key 2 picks it): "Sail" shows pressed.
    if (theirs("1")?.getAttribute("aria-pressed") === "true") mine.find((b) => b.dataset.rate === "6")?.setAttribute("aria-pressed", "true");
    el("calm-bar")?.classList.toggle("over", !!bar?.hidden);
  };
  if (bar && typeof MutationObserver !== "undefined") new MutationObserver(sync).observe(bar, { attributes: true, subtree: true, attributeFilter: ["aria-pressed", "hidden", "class"] });
  sync();
  // The band's real height, for what sits under it (the notes, a first crossing's tip, the sound question):
  // nothing while it is hidden, so those go back to where they were.
  const top = el("calm-top");
  if (top && typeof ResizeObserver !== "undefined")
    new ResizeObserver(() => {
      const h = top.getBoundingClientRect().height;
      document.documentElement.style.setProperty("--calm-h", h > 0 ? `${Math.round(h) + 8}px` : "0px");
    }).observe(top);
  // The bar stands where the strip stood: on a phone the orders sheet and a decision card sit on whichever is up
  // (--strip-live, which helm/hud.ts sets from the strip while that is shown).
  const cbar = el("calm-bar");
  if (cbar && typeof ResizeObserver !== "undefined")
    new ResizeObserver(() => {
      const h = Math.round(cbar.getBoundingClientRect().height);
      if (h > 0) document.documentElement.style.setProperty("--strip-live", `${h}px`);
    }).observe(cbar);
  el("cb-steer")?.addEventListener("click", hooks.steer);
  el("cb-map")?.addEventListener("click", hooks.map);
  el("cb-more")?.addEventListener("click", () => setDetails(true));
  el("calm-back")?.addEventListener("click", () => setDetails(false));
}
