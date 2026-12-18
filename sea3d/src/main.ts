// Phase 1: both boats side by side on a live sea.
//
// The boats are drawn from their real measurements (boats/), float on the
// same Gerstner sea that is drawn (waves.ts), and move by Theo's wave-motion
// model (motion.ts): heave, pitch and roll from each hull's own stability.
// The simple surface follower (standin.ts) is kept as a fallback.

import { pauseWhileUnsized } from "./shown";
import "./perfLog"; // ?perf: the frame recorder (first, so it sees the graphics context made below)
import * as THREE from "three";
import { ownWetMaterials } from "./boats/inWater";
import { detailFor } from "./seaDetail";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { BUILDERS, hasDetailedRandolph, loadDetailedModels, loadRandolphModel, type BoatModel } from "./boats/model";
import type { Quality } from "./boats/parts";
import { BOATS, STOCK_HULL, type BoatSpec } from "./boats/specs";
import { BoatMotion, KAYAK_V4, RANDOLPH_REVB, type HullParams } from "./motion";
import { SurfaceFollower, toWorld, type Placement } from "./standin";
import { Wake } from "./wake";
import { Contact } from "./contact";
import { FpsGuard, geometryOf, shadowsOn, startLook, type Look } from "./ultra";
import { JUDGE, SlowWatch } from "./helm/autoQuality";
import { mountNoCardNote } from "./noCardNote";
import { Atmosphere, softwareGraphics } from "./atmosphere";
import { Sea } from "./water";
import { SEA_STATES, components, heightAt, hsOf, type SeaState, type WaveComponent } from "./waves";
import { mountSailLink } from "./sailLink";
import { Clouds } from "./clouds";
import { seaUniforms } from "./seaSurface";
import { heightOf, titleHeading, titleShot } from "./framing";
import { paintMine } from "./boats/paintApply";
import { loadMyBoat, onMyBoatChange } from "./myboat";
import { hasDetailedStock, loadStockModel } from "./boats/stock";
import type { StockKey } from "./boats/specs";
import { setBacklight } from "./boats/nightlook";
import { HERO_CLOUD, HERO_GLOW, HERO_SEA, HERO_SEA_WARM, HERO_SKY_DAY, HERO_SUN, backAt, cardBelowOf, cardRightOf, heroLightFor, heroSpec, heroWaterlineFor } from "./titleHero";
import { prefetchHelmOnIntent } from "./helm/prefetch";
import { saveStill } from "./helm/still";
import { OceanSound, rigFor } from "./sound";
import { TitleShore } from "./titleShore";
import { TitleLandmarks } from "./titleLandmarks";
import { TitleCompany } from "./titleCompany";
import { TitleSound, startsAtFirstTouch } from "./titleSound";
import { TitleMusic } from "./titleMusic";
import { TitleTrack } from "./titleTrack";
import { addWhenBuilt, startWhenBuilt } from "./warmup";

// Which motion model moves the boats. Physics by default; ?motion=standin for the fallback.
const PHYSICS = new URLSearchParams(location.search).get("motion") !== "standin";
const HULLS: Record<BoatSpec["key"], HullParams> = {
  kayak: KAYAK_V4,
  randolph: RANDOLPH_REVB,
  ...STOCK_HULL,
};
interface Mover {
  heave: number; // waterline height above still water, m
  pitch: number; // rad, bow up +
  roll: number; // rad, heel to starboard +
  advance(comps: WaveComponent[], t: number): void;
}
const MOTION_LABEL = PHYSICS
  ? "Motion: physics model (each hull's own weight, buoyancy and stability)"
  : SurfaceFollower.label;
function newMotion(spec: BoatSpec, place: Placement, t: number): Mover {
  if (!PHYSICS) return new SurfaceFollower(spec, place);
  const m = new BoatMotion(HULLS[spec.key], place);
  m.t = t; // start from now, not from t = 0
  return m;
}
const SPACING = 2.6; // m between the boats' centrelines (display)
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const app = $("app");
const seaSelect = $<HTMLSelectElement>("sea");
const qualitySelect = $<HTMLSelectElement>("quality");
const headingSelect = $<HTMLSelectElement>("heading");
const underCheck = $<HTMLInputElement>("under");
const tourCheck = $<HTMLInputElement>("tour");
$("motion-label").textContent = MOTION_LABEL;
if (PHYSICS) $("motion-label").className = "muted";

// ---------- renderer, sky, light ----------
// No smoothing of edges (multisampling) on software graphics: it drew every pixel of the title
// four times there, half of each frame (Omar's speed list, rank 13: the runner showed 0.7 fps).
// Low already draws at half resolution there; graphics cards keep it.
const renderer = new THREE.WebGLRenderer({ antialias: !softwareGraphics(), preserveDrawingBuffer: true });
pauseWhileUnsized(renderer);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.55;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.05, 12000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 1.5;
controls.maxDistance = 80;
controls.maxPolarAngle = Math.PI * 0.495;
controls.autoRotateSpeed = 0.35;

// Late-afternoon sun low over the sea, so the glint shows the wave shapes.
const atmos = new Atmosphere(renderer, scene, camera);
atmos.set(10, 330, 0, true);

// ---------- sea, boats, wakes ----------
// The title's clock runs on each frame's own time (the browser's vsync time for the frame), not on
// when the frame's script happened to run: the script starts a few ms early or late from frame to
// frame, and with the camera close on a moving boat that showed as a judder (John, 15 Nov).
const clock = {
  start: performance.now(),
  t: 0,
  /** Seconds since the page started, as of the frame being drawn. */
  getElapsedTime(): number {
    return this.t;
  },
  /** Called once a frame with the frame's time (ms, rAF's clock); never runs backwards. */
  frame(now: number | undefined): void {
    const t = ((Number.isFinite(now) ? (now as number) : performance.now()) - this.start) / 1000;
    if (t > this.t) this.t = t;
  },
};
// ?quality=low|high|ultra picks the starting look; without a graphics card it starts Low, as
// the helm and the Boatyard do: at High, software graphics queued so many frames that leaving
// the title for the helm took 40-50 s after a few seconds on it (M1 start-up profile).
let look: Look = startLook(qualitySelect, atmos.software);
// And the title says so, with what to do about it (noCardNote.ts); not for ?gl=full's screenshots.
if (atmos.software) mountNoCardNote(atmos.gpu);
// High on a graphics card steps down to Low by itself, once, if this computer draws it too slowly
// (two 3 s windows of frames slower than about 36 ms, as the helm judges: helm/autoQuality.ts),
// unless ?quality= or the visitor's own pick set it. Its first 5 s aren't timed: the title's boats,
// shore and landmarks arrive then and build their shaders.
let autoLook = look === "high" && !new URLSearchParams(location.search).has("quality");
const slowWatch = new SlowWatch({ ...JUDGE, skipFrames: 60, skipMs: 5000 });
// The title screen's Set sail: fetch its simulator ahead so Set sail is quick (F2), once the
// visitor shows they mean to sail, or after eight seconds on a desktop (helm/prefetch.ts).
prefetchHelmOnIntent(
  new URL(new URLSearchParams(location.search).get("sandbox") ?? "./sandbox/", location.href).href,
  [document.getElementById("t-setsail"), document.getElementById("t-continue")],
  document.getElementById("title"),
  () => status.frames >= 3, // the title's sea on screen
);
// Leaving for the helm: its sea takes seconds to come on a slow computer, so it shows this picture meanwhile (helm/still.ts).
for (const [id, kind] of [["t-setsail", "setsail"], ["t-continue", "continue"]] as const)
  document.getElementById(id)?.addEventListener("click", () => saveStill(renderer.domElement, kind));
mountSailLink(); // "Sail this sea" follows the sea-state and quality pickers (after ?quality= is read)
let quality: Quality = geometryOf(look);
const sea = new Sea(quality);
scene.add(sea.mesh);
sea.mesh.receiveShadow = true; // boat shadows on the water (Ultra)

interface Boat {
  spec: BoatSpec;
  model: BoatModel;
  motion: Mover;
  wake: Wake;
  contact: Contact;
  place: Placement;
  tag: HTMLDivElement;
}
const boats: Boat[] = BOATS.map((spec) => {
  const tag = document.createElement("div");
  tag.className = "tag";
  tag.style.setProperty("--c", "#" + spec.colour.toString(16).padStart(6, "0"));
  tag.innerHTML = `<b></b><span></span>`;
  tag.querySelector("b")!.textContent = spec.key === "kayak" ? "Our kayak" : "Randolph boat (our model)";
  tag.querySelector("span")!.textContent = `${spec.length.toFixed(2)} m, ${spec.massKg} kg`;
  $("tags").appendChild(tag);
  const place = { x: 0, z: 0, yaw: 0 };
  return { spec, model: null!, motion: newMotion(spec, place, 0), wake: null!, contact: null!, place, tag };
});

function buildBoats(q: Quality): void {
  for (const b of boats) {
    if (b.model) {
      scene.remove(b.model.root);
      b.model.dispose();
    }
    if (b.wake) {
      scene.remove(b.wake.points);
      b.wake.dispose();
    }
    if (b.contact) {
      scene.remove(b.contact.collar, b.contact.spray);
      b.contact.dispose();
    }
    b.model = BUILDERS[b.spec.key](q);
    b.contact = new Contact(b.model.form, b.spec, q, b.model.root);
    b.contact.surface = (c, x, z, t) => sea.surfaceAt(c, x, z, t);
    scene.add(b.contact.collar, b.contact.spray);
    b.wake = new Wake(q, b.spec.cruiseSpeed, b.spec.beam, b.model.stern.x);
    b.wake.surface = (c, x, z, t) => sea.surfaceAt(c, x, z, t);
    shadowsOn(b.model.root);
    scene.add(b.model.root, b.wake.points);
  }
}

// ---------- the title's sound: the hero's sea, a bell buoy, a rope or the hull's lap, the menu's chime ----------
// (titleSound.ts.) Nothing plays until the visitor's first click or key (no autoplay); the
// button on the menu and N turn it off and on, and that choice is remembered (the same one
// as the helm's). It fades when the title goes: nothing here plays over the plain sea demo.
const sound = new OceanSound();
(window as unknown as { __sound: OceanSound }).__sound = sound; // read-only, for the live sound checks (Nina)
const titleSound = new TitleSound(sound);
titleSound.scene.gulls = new URLSearchParams(location.search).get("gulls") === "1"; // off until someone has heard it (Elena)
// The title's air (titleMusic.ts): a slow plucked tune of our own over a low pad, under the
// sea. It goes on and off with the sound; ?music=0 leaves the sea and its sounds alone.
const titleMusic = new TitleMusic(sound);
// John's track (titleTrack.ts, 14 Nov 2026) is the title's music now; ?music=air brings back the code-made air, ?music=0 neither.
const musicParam = new URLSearchParams(location.search).get("music");
titleMusic.on = musicParam === "air";
const titleTrack = new TitleTrack(sound);
titleTrack.on = musicParam !== "0" && musicParam !== "air";
(window as unknown as { __titleMusic: TitleMusic }).__titleMusic = titleMusic; // read-only, for the live sound checks (Nina)
{
  // The menu's speaker and the one in "Just watch the sea"'s corner (title.ts) show the same state.
  const btns = Array.from(document.querySelectorAll<HTMLButtonElement>("#t-sound, #t-sound2"));
  sound.onChange = () => {
    for (const btn of btns) {
      btn.setAttribute("aria-pressed", String(sound.on));
      // The state, not an order (Elena); the speaker shows it (John's almanac title, 14 Nov). Before
      // the first click it says it's waiting for one (browsers allow no sound until then), not "off",
      // which then read as flipping to "on" by itself (the Randolph team, #50, 13 Nov).
      btn.setAttribute("aria-label", sound.on ? "Sound: on" : startsAtFirstTouch(sound.on, sound.muted) ? "Sound: starts at your first click" : "Sound: off");
    }
  };
  sound.onChange();
  for (const btn of btns) btn.addEventListener("click", () => sound.toggle());
  const touch = (e: Event) => {
    if (!document.body.classList.contains("title")) return;
    const el = e.target as Element | null;
    if (e instanceof KeyboardEvent) {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || ["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
      if (e.code === "KeyN" && !el?.closest?.("input, select, textarea")) return sound.toggle();
    } else if (el?.closest?.("#t-sound, #t-sound2")) return; // the button says what it does itself
    if (startsAtFirstTouch(sound.on, sound.muted)) sound.enable(false); // on for now; not recorded as their choice
  };
  addEventListener("pointerdown", touch, true);
  addEventListener("keydown", touch, true);
  // The menu's chime: a soft note as the pointer crosses a choice, a small bell when it's chosen.
  document.querySelectorAll<HTMLElement>("#title nav > a, #title nav > details > summary, #title nav .links > *, #t-change").forEach((el, i) => {
    el.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && titleSound.chime(i));
    el.addEventListener("click", (e) => {
      titleSound.chime(i, true);
      // Leaving for another page in this tab: the sea fades as the page goes (and comes back
      // if the visitor returns with Back).
      const a = el.closest("a");
      if (a && !a.target && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && sound.on) {
        sound.disable(false);
        addEventListener("pageshow", (p) => p.persisted && !sound.muted && sound.enable(false), { once: true });
      }
    });
  });
}

// ---------- the title hero: the player's own boat, alone, at golden hour ----------
let hero: Boat | null = null;
const heroOn = () => document.body.classList.contains("title");
const heroPlace: Placement = { x: 0, z: 0, yaw: 0 };
let heroSink = 0; // m: the title's boat sits this much deeper (heroWaterlineFor)
let heroMats: THREE.Material[] = []; // her own copies of the materials at the water (ownWetMaterials)
function buildHero(q: Quality): void {
  if (hero) {
    scene.remove(hero.model.root, hero.wake.points, hero.contact.collar, hero.contact.spray);
    hero.model.dispose();
    hero.wake.dispose();
    hero.contact.dispose();
    for (const m of heroMats) m.dispose();
    heroMats = [];
    hero = null;
  }
  if (!heroOn()) return;
  const spec = heroSpec(loadMyBoat());
  const model = BUILDERS[spec.key](q);
  paintMine(model); // the player's own paint, looks only (boats/paintApply.ts)
  const contact = new Contact(model.form, spec, q);
  contact.collar.visible = contact.spray.visible = !model.twinHull && spec.key !== "randolph";
  // A white hull's wet line at the sea, hers alone (Elena; Lena: not the shared in-water hook).
  const wl = heroWaterlineFor(spec.key);
  heroSink = wl.sink;
  if (wl.wet > 0) {
    heroMats = ownWetMaterials(model.root, spec.cgBelowWaterline + heroSink);
    contact.wetTitle(model.root, heroMats, wl.wet);
  }
  const wake = new Wake(q, spec.cruiseSpeed, spec.beam, model.stern.x);
  shadowsOn(model.root);
  scene.add(model.root, wake.points, contact.collar, contact.spray);
  hero = { spec, model, motion: newMotion(spec, heroPlace, clock.getElapsedTime()), wake, contact, place: heroPlace, tag: null! };
  sound.rig = rigFor(spec.key);
  sound.length = spec.length;
  titleSound.scene.sails = sound.rig === "shrouds"; // ropes creak only on a boat that has them
  heroLight();
  // A stock boat's detailed model loads on demand: swap it in when it arrives.
  if (spec.key.startsWith("stock_") && !hasDetailedStock(spec.key as StockKey)) {
    const k = spec.key as StockKey;
    void loadStockModel(k).then((ok) => ok && hero?.spec.key === k && buildHero(quality));
  }
  // So does the Randolph boat's (boats/model.ts).
  if (spec.key === "randolph" && !hasDetailedRandolph()) void loadRandolphModel().then((ok) => ok && hero?.spec.key === "randolph" && buildHero(quality));
}
const clouds = new Clouds(quality);
clouds.group.visible = false;
scene.add(clouds.group);
let heroWas = false;
let demoStale = false; // the detailed models came while the title was up: the demo boats are built when it goes
let heroL = heroLightFor("kayak");
const HERO_WARM_WHITE = new THREE.Color(0xffe2c4); // the low boat's sun, part way to white (titleHero.ts sunWhite)
// The shore on the title's horizon (titleShore.ts): asked for once the title is drawing, never before.
let shore: TitleShore | null = null;
let shoreAsked = false;
const osmCredit = document.getElementById("osm");
// The Bay Bridge and the buoys round the title's spot (titleLandmarks.ts), with the shore.
let marks: TitleLandmarks | null = null;
// Other boats about on the title's water, for life (titleCompany.ts): display only.
let company: TitleCompany | null = null;
function shoreShown(on: boolean): void {
  if (shore) shore.mesh.visible = on;
  if (marks) marks.root.visible = on;
  if (company) company.root.visible = on;
  if (osmCredit) osmCredit.hidden = !(on && shore);
}
/** The title's light for the boat it shows now (again whenever the boat changes). */
function heroLight(): void {
  if (!heroOn()) return;
  heroL = heroLightFor(hero?.spec.key ?? "kayak");
  // ?sunel=55 (or -18) shows the title's boat at noon or at night: for look reviews only.
  const sunEl = new URLSearchParams(location.search).get("sunel");
  const el = sunEl !== null && Number.isFinite(Number(sunEl)) ? Number(sunEl) : HERO_SUN.el;
  atmos.set(el, HERO_SUN.az, 0, true);
  // A boat with sails: lit from astern and to one side (Ines, 12 Nov; the sun moved off her
  // 13 Nov), her near side in her own shadow, her edges and sails lit, little fill from the
  // sky. A boat without: the sun over the lens's shoulder, on the side we see (heroLightFor).
  heroPlace.yaw = titleHeading(atmos.sunDir, heroL.sunOff);
  setBacklight(atmos.sunDir, heroL.back * backAt(el), atmos.sun.color);
  atmos.sun.intensity *= heroL.sun;
  atmos.sun.color.lerp(HERO_WARM_WHITE, heroL.sunWhite);
  atmos.hemi.intensity *= heroL.fill;
  scene.environmentIntensity = heroL.env;
}
/** Into or out of the title: the hero's boat, sun, sky and sea; or the two demo boats as before. */
function heroMode(): void {
  const on = heroOn();
  if (on === heroWas && (!on || hero)) return;
  heroWas = on;
  buildHero(quality);
  // The demo's second boat is the Randolph boat: her detailed model is fetched when the demo is first seen.
  if (!on && !hasDetailedRandolph()) void loadRandolphModel().then((ok) => ok && (heroOn() ? (demoStale = true) : buildBoats(quality)));
  if (!on && demoStale) {
    demoStale = false;
    buildBoats(quality); // the detailed demo boats, now the title's boat is gone
  }
  for (const b of boats) {
    b.model.root.visible = b.wake.points.visible = !on;
    b.contact.collar.visible = b.contact.spray.visible = !on;
    b.tag.style.visibility = on ? "hidden" : "";
  }
  clouds.group.visible = on;
  controls.enabled = !on;
  shoreShown(on);
  if (on) {
    atmos.cloud = HERO_CLOUD;
    atmos.setGlow(HERO_GLOW.scale, HERO_GLOW.radius); // small and tight: no veil over the boat
    clouds.seed(HERO_SKY_DAY);
    setSea("title", HERO_SEA);
    heroLight();
  } else {
    atmos.cloud = 0;
    atmos.setGlow();
    setBacklight(atmos.sunDir, 0);
    atmos.set(10, 330, 0, true);
    seaUniforms.uSeaSky.value.set(0, 0, 0, 0);
    seaUniforms.uSeaBreak.value.set(0, 0, 0, 0);
    seaUniforms.uSeaWarm.value.set(0, 0, 0, 0);
    seaUniforms.uSeaGlint.value.set(0, 0, 0, 0);
    camera.fov = 45;
    camera.updateProjectionMatrix();
    setSea(seaSelect.value);
    placeBoats();
    goTo("side", true);
  }
}

let comps: WaveComponent[] = [];
let seaKey = seaSelect.value;
function setSea(key: string, state: SeaState = SEA_STATES[key]): void {
  seaKey = key;
  comps = components(state);
  sea.setSea(state.hs);
  for (const b of [...boats, ...(hero ? [hero] : [])]) {
    b.motion = newMotion(b.spec, b.place, clock.getElapsedTime());
    b.wake.reset();
  }
}

/** Heading of both boats relative to the waves. Positions: side by side, across the heading. */
function placeBoats(): void {
  const waves = SEA_STATES[seaKey].meanDirection; // waves travel this way (from +x towards +z)
  const rel = Number(headingSelect.value); // degrees between the bow and the wave direction
  const heading = waves + THREE.MathUtils.degToRad(rel);
  const yaw = -heading; // three.js rotation.y
  boats.forEach((b, i) => {
    const off = (i === 0 ? -0.5 : 0.5) * SPACING;
    const [x, z] = toWorld(0, off, { x: 0, z: 0, yaw });
    b.place.x = x;
    b.place.z = z;
    b.place.yaw = yaw;
    b.motion = newMotion(b.spec, b.place, clock.getElapsedTime());
    b.wake.reset();
  });
}

function setQuality(l: Look): void {
  look = l;
  const q = geometryOf(l);
  quality = q;
  sea.setQuality(q);
  sea.setDetail(detailFor(l));
  buildBoats(q);
  if (hero) buildHero(q);
  // Low on software graphics (no graphics card) draws at half resolution to keep moving.
  const ratio = q === "high" ? Math.min(window.devicePixelRatio, 2) : atmos.software ? 0.5 : 1;
  renderer.setPixelRatio(ratio);
  atmos.setBloom(q === "high");
  atmos.setUltra(l === "ultra");
  atmos.setPixelRatio(ratio);
}

/** Build the scene's shaders a few a frame, off the drawing, then start (or carry on) the drawing. */
function drawWhenBuilt(): void {
  const g = ++builds;
  startWhenBuilt(
    renderer,
    scene,
    camera,
    () => {
      if (g !== builds) return; // the look changed again meanwhile: that change's own build starts the drawing
      if (heldAt) clock.start += performance.now() - heldAt; // the sea carries on from where it stood
      heldAt = 0;
      renderer.setAnimationLoop(frame); // the first start; after a hold it is running already
    },
    [(r, sc, cam) => clouds.warm(r, sc, cam), ...atmos.postWarms()],
    () => atmos.sceneTarget(),
    8000,
    true,
  );
}
/** True once the first picture's shaders have been asked for (before that, a new look just waits for them). */
let drawing = false;
/** When the drawing was held for a change of look (ms, performance.now), or 0. */
let heldAt = 0;
/** How many builds have been asked for: only the latest one starts the drawing. */
let builds = 0;
/**
 * Change the look on a running page. Another look means other shaders for nearly everything (35 on
 * the title), and drawn straight away they were all built inside one frame: 6.7 s of a locked page
 * on John's GTX 1660 Ti when the title stepped itself down to Low (21 Nov 2026). So the drawing is
 * held on its last picture while they are built as at the start (startWhenBuilt, a few a frame,
 * the page answering meanwhile), and carries on when they are ready.
 */
function changeLook(l: Look): void {
  // Held by a flag the frame reads, not by stopping the loop: stopped from inside its own frame,
  // three's loop keeps its old request going, and the restart would then draw every frame twice.
  if (drawing && !heldAt) heldAt = performance.now();
  setQuality(l);
  if (drawing) drawWhenBuilt();
}

// ---------- camera presets ----------
interface Shot {
  pos: [number, number, number]; // in the boats' frame: +x ahead, +z to starboard
  look: [number, number, number];
}
const SHOTS: Record<string, Shot> = {
  side: { pos: [3.5, 2.6, 7.5], look: [0, 0.2, 0] },
  kayak: { pos: [2.6, 1.5, -3.6], look: [0, 0.1, -SPACING / 2] },
  randolph: { pos: [1.8, 1.2, 3.6], look: [0, 0.35, SPACING / 2] },
  low: { pos: [9, 1.3, 1.2], look: [0, 0.3, 0] },
  high: { pos: [-14, 11, 10], look: [0, 0, 0] },
};
let tween: { from: [THREE.Vector3, THREE.Vector3]; to: [THREE.Vector3, THREE.Vector3]; t0: number } | null = null;
function shotVectors(key: string): [THREE.Vector3, THREE.Vector3] {
  const s = SHOTS[key];
  const yaw = boats[0].place.yaw;
  const w = (p: [number, number, number]) => {
    const [x, z] = toWorld(p[0], p[2], { x: 0, z: 0, yaw });
    return new THREE.Vector3(x, p[1], z);
  };
  return [w(s.pos), w(s.look)];
}
function goTo(key: string, instant = false): void {
  const to = shotVectors(key);
  document.querySelectorAll<HTMLButtonElement>("#shots button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.shot === key)));
  if (instant) {
    camera.position.copy(to[0]);
    controls.target.copy(to[1]);
    tween = null;
  } else {
    tween = { from: [camera.position.clone(), controls.target.clone()], to, t0: performance.now() };
  }
}
document.querySelectorAll<HTMLButtonElement>("#shots button").forEach((b) => b.addEventListener("click", () => goTo(b.dataset.shot!)));

// ---------- controls ----------
seaSelect.addEventListener("change", () => {
  setSea(seaSelect.value);
  placeBoats();
});
qualitySelect.addEventListener("change", () => {
  autoLook = false; // the visitor's pick is never changed for them
  changeLook(qualitySelect.value as Look);
});
headingSelect.addEventListener("change", () => {
  placeBoats();
  goTo(document.querySelector<HTMLButtonElement>('#shots button[aria-pressed="true"]')?.dataset.shot ?? "side");
});
underCheck.addEventListener("change", () => sea.setSeeThrough(underCheck.checked));
tourCheck.addEventListener("change", () => (controls.autoRotate = tourCheck.checked));
/**
 * The part of the window the title's menu covers, which is not drawn (speed list, 14 Nov: the sea under
 * the opaque menu was a quarter of the title's drawing on a computer with no graphics card). The camera
 * keeps its whole-window frame (setViewOffset), so what shows beside the menu is the same picture.
 */
const hidden = { left: 0, bottom: 0 };
function underMenu(card: HTMLElement | null): { left: number; bottom: number } {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (!card || card.hidden || !document.body.classList.contains("title") || document.body.classList.contains("sea-only")) return { left: 0, bottom: 0 };
  const cs = getComputedStyle(card);
  // Only once it's fully in (it fades in over a second), solid, and across one whole edge.
  if (cs.display === "none" || cs.opacity !== "1" || !/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(cs.transform)) return { left: 0, bottom: 0 };
  const r = card.getBoundingClientRect();
  if (r.left <= 0 && r.top <= 0 && r.bottom >= h - 1 && r.right < w * 0.7) return { left: Math.floor(r.right) - 1, bottom: 0 };
  if (r.left <= 0 && r.right >= w - 1 && r.bottom >= h - 1 && r.top > h * 0.2) return { left: 0, bottom: Math.floor(h - r.top) - 1 };
  return { left: 0, bottom: 0 };
}
function fitView(force = false): void {
  const want = underMenu(heroOn() ? document.getElementById("title") : null);
  if (!force && want.left === hidden.left && want.bottom === hidden.bottom) return;
  hidden.left = Math.max(0, want.left);
  hidden.bottom = Math.max(0, want.bottom);
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dw = w - hidden.left;
  const dh = h - hidden.bottom;
  camera.aspect = w / h;
  if (hidden.left || hidden.bottom) camera.setViewOffset(w, h, hidden.left, 0, dw, dh);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  renderer.setSize(dw, dh);
  renderer.domElement.style.marginLeft = hidden.left ? `${hidden.left}px` : "";
  atmos.setSize(dw, dh);
}
window.addEventListener("resize", () => fitView(true));

setQuality(look);
// The detailed (Blender) boats, when the build has them: swap them in once loaded.
const detailed = loadDetailedModels().then((ok) => {
  if (ok) {
    // Under the title the two demo boats wait until it goes. Built now, they put their in-water look
    // (the sea-wash loops, inWater.ts) on the detailed materials, which the title's boat shares with
    // them (clones share materials), so each of her ten-odd shaders grew it too: about 0.45 s each to
    // prepare on Direct3D, and the title froze for 4.5 s just after it first moved (John's PC).
    if (heroOn()) demoStale = true;
    else buildBoats(quality);
    heroWas = !heroOn();
    heroMode();
  }
});
setSea(seaKey);
placeBoats();
goTo("side", true);
heroMode();
new MutationObserver(heroMode).observe(document.body, { attributes: true, attributeFilter: ["class"] });
onMyBoatChange(() => heroOn() && buildHero(quality));

// ---------- hooks for the smoke test ----------
interface BoatStatus {
  key: string;
  heave: number;
  pitch: number;
  roll: number;
  surface: number; // sea height at the boat's centre
}
const status = {
  frames: 0,
  hs: 0,
  sea: seaKey,
  quality,
  seaVertices: 0,
  motion: MOTION_LABEL,
  physical: PHYSICS,
  boats: [] as BoatStatus[],
  maxRoll: {} as Record<string, number>, // largest |roll| seen since the sea state was set, rad
  /** The boat the title hero shows ("" when the title is off). */
  hero: "",
  /** True once the title stepped itself down to Low (too slow at High). */
  stepped: false,
};
(window as unknown as { __sea3d: typeof status }).__sea3d = status;
seaSelect.addEventListener("change", () => (status.maxRoll = {}));

// ---------- loop ----------
/** What titleShot needs to know about the hero's boat now. */
function heroHost(t: number) {
  const b = hero!;
  return {
    camera,
    controls,
    yaw: () => b.place.yaw,
    length: () => b.spec.length,
    height: () => heightOf(b.model.root, b.model.root.position.y + b.spec.cgBelowWaterline),
    water: (x: number, z: number) => heightAt(comps, x, z, t),
    sunDir: () => atmos.sunDir,
  };
}
let heroT = 0;
function heroDt(t: number): number {
  const dt = Math.min(0.1, Math.max(0, t - heroT));
  heroT = t;
  return dt;
}
const guard = new FpsGuard();
const bowW = new THREE.Vector3();
const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
const v = new THREE.Vector3();
let rigHeave = 0; // camera height offset that follows the swell
let soundT = 0;
let heldSoundAt = 0;
/** The title's sound runs while the title is up, and fades out when it goes. `dt`: seconds since the last call. */
function titleSounds(dt: number): void {
  if (document.body.classList.contains("title")) {
    titleSound.update(dt);
    titleMusic.update();
    titleTrack.update();
  } else if (sound.on) sound.disable(false);
}
const frame = (now?: number): void => {
  if (heldAt) {
    // Held while a new look's shaders are built (changeLook): no picture, but the title's sound carries on.
    const n = performance.now();
    titleSounds(Math.min(0.1, (n - heldSoundAt) / 1000));
    heldSoundAt = n;
    return;
  }
  heldSoundAt = performance.now();
  clock.frame(now);
  const t = clock.getElapsedTime();
  if (slowWatch.tick(t * 1000, autoLook && !document.hidden)) {
    autoLook = false;
    qualitySelect.value = "low";
    status.stepped = true;
    changeLook("low");
    return; // no picture this frame: the next one is drawn when the new shaders are built
  }
  titleSounds(t - soundT);
  soundT = t;
  sea.update(comps, t);
  status.boats = boats.map((b) => {
    b.motion.advance(comps, t);
    const root = b.model.root;
    root.position.set(b.place.x, b.motion.heave - b.spec.cgBelowWaterline, b.place.z); // heave is waterline-relative; origin is the CG
    root.rotation.set(b.motion.roll, b.place.yaw, b.motion.pitch, "YZX");
    b.model.animate(t);
    b.wake.update(comps, t, b.place);
    root.updateMatrixWorld();
    bowW.set(b.contact.bow[0], b.spec.cgBelowWaterline, b.contact.bow[1]);
    root.localToWorld(bowW);
    b.contact.update(comps, t, b.place, hsOf(comps), {
      speed: b.spec.cruiseSpeed,
      bowClearance: bowW.y - heightAt(comps, bowW.x, bowW.z, t),
      light: atmos.foamLight,
    });
    status.maxRoll[b.spec.key] = Math.max(status.maxRoll[b.spec.key] ?? 0, Math.abs(b.motion.roll));
    return {
      key: b.spec.key,
      heave: b.motion.heave,
      pitch: b.motion.pitch,
      roll: b.motion.roll,
      surface: heightAt(comps, b.place.x, b.place.z, t),
    };
  });
  if (hero) {
    const b = hero;
    b.motion.advance(comps, t);
    const root = b.model.root;
    root.position.set(b.place.x, b.motion.heave - b.spec.cgBelowWaterline - heroSink, b.place.z);
    root.rotation.set(b.motion.roll, b.place.yaw, b.motion.pitch, "YZX");
    b.model.animate(t);
    b.wake.update(comps, t, b.place);
    root.updateMatrixWorld();
    bowW.set(b.contact.bow[0], b.spec.cgBelowWaterline, b.contact.bow[1]);
    root.localToWorld(bowW);
    b.contact.update(comps, t, b.place, hsOf(comps), {
      speed: b.spec.cruiseSpeed,
      bowClearance: bowW.y - heightAt(comps, bowW.x, bowW.z, t),
      light: atmos.ambient,
    });
    // The shot: titleShot's 20 s loop, the boat right of the menu, looking into the low sun.
    const card = document.getElementById("title");
    const shot = titleShot(heroHost(t), t, cardRightOf(card, window.innerWidth), cardBelowOf(card, window.innerWidth, window.innerHeight), heroL.sunOff, heroL.camH);
    fitView();
    camera.position.copy(shot.pos);
    camera.quaternion.copy(shot.quat);
    if (camera.fov !== shot.fov) {
      camera.fov = shot.fov;
      camera.updateProjectionMatrix();
    }
    if (!shoreAsked && status.frames > 3) {
      shoreAsked = true;
      company = new TitleCompany(quality);
      void addWhenBuilt(renderer, scene, camera, company.root, () => atmos.sceneTarget());
      void TitleShore.load(HERO_SUN.az, { sunDir: atmos.sunDir, sun: atmos.sun.color, haze: atmos.fog.color }).then((s) => {
        if (!s) return;
        shore = s;
        void addWhenBuilt(renderer, scene, camera, s.mesh, () => atmos.sceneTarget());
        marks = new TitleLandmarks(HERO_SUN.az);
        void addWhenBuilt(renderer, scene, camera, marks.root, () => atmos.sceneTarget());
        shoreShown(heroOn());
      });
    }
    marks?.update(t);
    company?.update(t, (x, z) => heightAt(comps, x, z, t));
    const under = heightAt(comps, camera.position.x, camera.position.z, t) + 0.35;
    if (camera.position.y < under) camera.position.y = under;
    clouds.update(t, heroDt(t), camera, HERO_CLOUD, 0, 0, 3, 1, atmos.sunDir, atmos.fog.color, atmos.ambient);
    clouds.closeIn(atmos.fog);
    atmos.cloud = clouds.cover;
    clouds.seaSky(seaUniforms.uSeaSky.value);
    clouds.seaBreak(seaUniforms.uSeaBreak.value);
    // The far water takes some of the sky's warm horizon; the near water stays cool and dark (Elena).
    seaUniforms.uSeaWarm.value.set(atmos.fog.color.r, atmos.fog.color.g, atmos.fog.color.b, HERO_SEA_WARM);
    seaUniforms.uSeaGlint.value.set(atmos.sun.color.r, atmos.sun.color.g, atmos.sun.color.b, heroL.glint);
    sea.setSun(atmos.glintDir, atmos.glintLight);
    atmos.render();
    status.frames++;
    status.hs = hsOf(comps);
    status.hero = b.spec.key;
    return;
  }
  status.hero = "";
  fitView();
  // Camera rides the swell with the boats (mean heave), and never dips under the water.
  const meanHeave = boats.reduce((a, b) => a + b.motion.heave, 0) / boats.length;
  const dy = meanHeave - rigHeave;
  rigHeave = meanHeave;
  camera.position.y += dy;
  controls.target.y += dy;
  if (tween) for (const p of [...tween.from, ...tween.to]) p.y += dy;
  if (tween) {
    const k = Math.min((performance.now() - tween.t0) / 1200, 1);
    const e = ease(k);
    camera.position.lerpVectors(tween.from[0], tween.to[0], e);
    controls.target.lerpVectors(tween.from[1], tween.to[1], e);
    if (k >= 1) tween = null;
  }
  controls.update();
  const floor = heightAt(comps, camera.position.x, camera.position.z, t) + 0.35;
  if (camera.position.y < floor) camera.position.y = floor;
  sea.setSun(atmos.glintDir, atmos.glintLight);
  // Ultra: focus where the camera looks, shadows round both boats; back to High if too slow.
  if (atmos.ultra) {
    atmos.setFocus(camera.position.distanceTo(controls.target));
    atmos.shadowAround(controls.target, 6);
  }
  if (guard.tick(t, look === "ultra")) {
    qualitySelect.value = "high";
    changeLook("high");
    return; // as the step down to Low: the next picture when its shaders are built
  }
  atmos.render();
  // Name tags above each boat.
  const w = window.innerWidth;
  const h = window.innerHeight;
  for (const b of boats) {
    v.set(0, b.model.tagHeight, 0);
    b.model.root.localToWorld(v);
    v.project(camera);
    const show = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
    b.tag.style.display = show ? "" : "none";
    if (show) b.tag.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -100%)`;
  }
  status.frames++;
  status.hs = hsOf(comps);
  status.sea = seaKey;
  status.quality = quality;
  status.seaVertices = sea.vertexCount;
};
// Under the title the first frame waits (3 s at most) for the detailed boat, so her shaders are prepared
// in the one pause before the first picture, with the sea's, not in a freeze just after it first moves.
void Promise.race([heroOn() ? detailed : null, new Promise((r) => setTimeout(r, 3000))]).finally(() => {
  drawing = true;
  drawWhenBuilt();
});
