// Take the helm: you steer our kayak across the Atlantic on a real 2020 launch,
// in hops of time, and the autopilot sails the same weather beside you as a
// ghost. The simulator runs in the browser (helm/worker.ts, Sam's
// boatsim.sandbox.helm); this page draws the boat, the chart, the forecast and
// the results card. Display only: the physics is all in the simulator.

import { pauseWhileUnsized } from "./shown";
import "./perfLog"; // ?perf: the frame recorder (first, so it sees the graphics context made below)
import * as THREE from "three";
import { setRainOnSea } from "./rainRings";
import { FOAM_LAMP_UNIFORMS, NAV_NIGHT } from "./boats/navlights";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Atmosphere, softwareGraphics, sunPosition } from "./atmosphere";
import { HORIZON, Sea, inChesapeake } from "./water";
import { forcedSea } from "./seaTest";
import { seaUniforms } from "./seaSurface";
import { MIRROR_LAYER, Mirror, reflectable } from "./mirror";
import { LAND_HORIZON, NearbyLand } from "./land/nearby";
import { BayDepths } from "./land/depth";
import { ANNAPOLIS_COURSE, BAY_WINDS, BREEZES, HARBOUR_WINDS, harbourExit, LIGHT_FINISH_WORDS, LIGHT_STONES_M, THOMAS_POINT, bestKey, readBest, runTime, saveBest, toLatLon, toTheLight, toXY, triangle, type Breeze, type Course, type CourseKind, type LatLon, type XY } from "./helm/course";
import { Buoys } from "./helm/buoys";
import { CHASE_FOV, ChaseCam } from "./helm/chaseCam";
import { PLACES } from "./land/place";
import { DROP_POINT } from "./helm/today";
import { metresPerDegree } from "./land/shader";
import { Clouds, cloudFromSun, fogChance } from "./clouds";
import { Spindrift } from "./spindrift";
import { RainBands } from "./rainbands";
import { Traffic } from "./traffic";
import { shipStandIn } from "./boats/ships";
import { standIns, Wildlife } from "./wildlife";
import { spindrift as sprayFor, sprayVisibility } from "./storm";
import { Rain, rainFromRate, rainFromStorm } from "./rain";
import { BUILDERS, hasDetailedKayak, hasDetailedRandolph, loadDetailedModels, loadRandolphModel, randolphSettled, type BoatModel } from "./boats/model";
import { KAYAK, PLAYABLE_STOCK, RANDOLPH, STOCK, STOCK_HULL, isStock, playerName, type BoatSpec } from "./boats/specs";
import { hasDetailedStock, loadStockModel } from "./boats/stock";
import { apparentFlow, rudderFor } from "./boats/gear";
import { BoatMotion, KAYAK_V4, RANDOLPH_REVB, RANDOLPH_REVC, RANDOLPH_REVE1, type HullParams } from "./motion";
import { paintMine } from "./boats/paintApply";
import { resultsBoatName, resultsRowLabel, saveMyCrossing } from "./myCrossing";
import { loadMyBoat, onMyBoatChange, randolphAsBuilt, myBoatYardLink, saveMyBoat, type MyBoat } from "./myboat";
import { LAUNCH, SET_SAIL, fromUrl, implied, withChoices, type SetSail } from "./helm/setsail";
import { mountSetSailCard } from "./helm/setsailCard";
import { Wake } from "./wake";
import { Wetness } from "./boats/wet";
import { Drain } from "./drain";
import { ShortWaveRide, type KnockdownTiming } from "./boats/ride";
import { PropWash } from "./boats/propwash";
import { Contact } from "./contact";
import { heightAt, MixedSea as LiveSea, type WaveComponent } from "./waves";
import { SeaStateFeed, type Systems } from "./seastate";
import type { Placement } from "./standin";
import { Chart, TONE_COLOUR, TRACK, type LandBounds } from "./replay/chart";
import { SNAG_GONE, angleAt, commsAt, describeEvent, failedPart, failuresAt, isNotable, snagGone, lastHour, loadIndex, loadReplay, planAt, positionAt, stayedOver, toneOf, valueAt, type Replay, type ReplayEvent } from "./replay/data";
import { pickVoyage, watchWorker, type WatchInfo } from "./helm/watchSource";
import { RACE_DAYS, raceLink, sailLink, watchLink, whoFromUrl, type RaceId } from "./helm/whoSteers";
import { QUIET_NOTE, QUIET_RATE, drainStep, inStretch, lookExpect, lookPace, quietStepUp, firstCallCap, runHours, runOutStep, stopStretch, voyageDone } from "./helm/timebar";
import { statusAtPicture } from "./helm/readings";
import { waysOn, type EndMode, type WayCtx, type WayId } from "./helm/ending";
import { LANDMARKS, offsetOf as landmarkOffset } from "./land/landmarks";
import { AZORES_OFF_PICO, azoresDue, azoresNote, azoresSmallPrint, azoresText, azoresYes } from "./helm/azores";
import { DOCK_LOOK, DOCK_MIN_S, DOCK_PULL, DOCK_SEA, Dock, LANDING_LOOK, LANDING_S, LANDING_WAY, leavesFromDock } from "./helm/dock";
import { LOOK, boardWords, dragLook, eyeFor, lensAfterWheel } from "./helm/onboard";
import { ARRIVAL_AT, ARRIVAL_S, CABO_DA_ROCA, arrivalShot, bannerSpot, onScreen, type Box } from "./helm/arrivalShot";
import { HIGHLIGHT_WORDS, raceHighlights, watchHighlights } from "./helm/highlights";
import { saveChallengeRun } from "./helm/challengeBest";
import { MilestoneWatch, crossingMilestones, fraction, milestoneNote, nextWords } from "./helm/milestones";
import { TIP_MS, goalWords, isLearning, isNewcomer, markSeen, tipWords, wasSeen, type TipId } from "./helm/guide";
import { bestWords, finishedACrossing, loadPersonalBest, savePersonalBest, toBeatWords } from "./helm/personalBest";
import { outcomeLine } from "./replay/story";
import { drawPostcard, savePng } from "./replay/postcard";
import { raceGone, raceHeadline, raceLabel, racePick, raceWorker, seasonCell, seasonWords, swapSides, type RaceCard, type RaceInfo, type SeasonRun, type SeasonVerdict } from "./helm/raceSource";
import { copyText } from "./helm/share";
import { HEADING, HeldAxis, POWER, keyAxis, latestOnly } from "./helm/keys";
import { rollFromWheel } from "./helm/wheel";
import { VoyageKeeper } from "./helm/voyageKeeper";
import { REAL_TIME as SAVED_REAL_TIME, backOnResume, clearVoyage, loadVoyage, sameOrder, welcomeBack, type SavedBack } from "./helm/voyageSave";
import { GAMBLE_AGAIN_H, ROUTE_BIG_KM, routeBigCard } from "./helm/routeCall";
import { SPRINT_GAP_H, sprintCard, sprintDue, sprintLevels, sprintRunCap, sprintStake } from "./helm/sprint";
import { baseOption, stakeWords } from "./helm/stakes";
import { FrameJudge, PREF_KEY, SlowWatch, isLevel, levelSettings, startLevel, type Level } from "./helm/autoQuality";
import { Ghost } from "./helm/ghost";
import { Rival, rivalOffset } from "./helm/rival";
import { LIGHT_WIND_FROM, MEDAL_WORDS, ROBOT_SECS, clock as trialClock, ghostAt, medalFor, medalTime, readGhost, saveGhost, turnTrack, type Medal, type Track } from "./helm/trial";
import { COUNTS_AFTER_S, WheelSession, canTakeWheel, summary as wheelSummary, type WheelFrame, type WheelResult } from "./helm/wheelSession";
import { HelmGame, OUTCOME, airtimeText, stopText, type Card, type ForecastRow, type Heading, type Mode, type OrderResult, type BestHeading, type Outlook, type Preview, type Status, type Stop } from "./helm/game";
import { Compass } from "./helm/compass";
import { askedChallenge } from "./sailLink";
import { drawForecast } from "./helm/forecast";
import { sandboxThere } from "./sandbox";
import { OPTION_COLOURS, drawCallMap, type LandMask, type Line } from "./helm/callmap";
import { bundleUrl, loadChallenges, startLabel, type Challenge } from "./helm/challenges";
import { CALLS, HONEST, briefing, callAllowed, callToast, goalChip, missionHead, starsText, type Stars } from "./helm/mission";
import { START_H, knockdownNote } from "./helm/roughStart";
import { countedList, repeatGapH } from "./helm/story";
import { ISLANDS_AGAIN_H, ISLANDS_KEEP_TITLE, ISLANDS_NOTE, ISLANDS_ROUND, ISLANDS_ROUND_TITLE, fishingAhead, intoFishing, islandsText } from "./helm/islands";
import { EASE_POWER, MOTORS_STOP_SOC, NIGHT_OVER_H, NIGHT_RUN_H, SUNRISE_GHI, morningPlan, morningPower, NIGHT_AFTER_PUSH_H, handBackCard, handBackNote, handBackSay, nightLine, nightOpener, pickPush, pushCard, pushHeading, powerAfter, pushOrders, worthAskingAgain } from "./helm/powerCall";
import { afterBlow, backWords, knockWords, SLOW_POWER, stormKeep, stormNote, type Slowed } from "./helm/stormCall";
import { escFoot, escPick, type EscWhy } from "./helm/escChoice";
import { loadPorts, portHint, portName } from "./helm/ports";
import { localTime, shortLocal, zoneLabel } from "./replay/localtime";
import { tapeItems, type TapeMark } from "./replay/skytape";
import { Hud, setRacers, showStrip } from "./helm/hud";
import { bareRacer, farBoatTag, raceLine } from "./helm/raceWords";
import { bandLine, slideRoom } from "./framing";
import { focusBoat, type Focus } from "./focus";
import { equipmentParts } from "./replay/equipment";
import { equipmentIcons } from "./replay/hud";
import { DETAILS_KEY, initCalm, setDetails, ordersButton, quietNote, showCalm, showCalmBoat, showCalmDay, wantsDetails } from "./helm/calm";
import { Cinema, filmButtons, heightOf, knockdownShot, motorShot, slideTo, type CinemaHost, type Moment } from "./cinema";
import { OceanSound, rigFor as rigOf } from "./sound";
import { loadPois, passes, PoiCards, wreckBelow, type Poi } from "./pois";
import { autopilotNote, maybeJson, standing, standingText, type Board, type Grid } from "./results";
import { callLines, callName, headline, leaves, numbers, story, type Call } from "./helm/story";
import { drawEach, intoTarget, startWhenBuilt } from "./warmup";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const params = new URLSearchParams(location.search);
/** The Set sail card's choices this page opened with (the URL, old ?practice and ?challenge links included). */
const SS: SetSail = fromUrl(location.search);
// ?go=1 sets sail once: a reload (or Play again) comes back to the filled-in card.
if (params.get("go") === "1") history.replaceState(null, "", `${location.pathname}${withChoices(location.search, SS)}${location.hash}`);
const KN = 1.94384;
const utc = (iso: string) => Date.parse(/(Z|[+-]\d\d:\d\d)$/i.test(iso) ? iso : iso + "Z");

// ---------- 3D ----------
// No smoothing of edges (multisampling) on software graphics, where it drew every pixel four
// times (as on the title, #608); graphics cards keep it.
const renderer = new THREE.WebGLRenderer({ antialias: !softwareGraphics(), preserveDrawingBuffer: true });
pauseWhileUnsized(renderer);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.55;
$("app").appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.05, 12000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 2;
controls.maxDistance = 60;
controls.maxPolarAngle = Math.PI * 0.495;
camera.position.set(-6.5, 2.2, -3.5); // from her port side, so she heads right-to-left before the start (Ines)
controls.target.set(0, 0.3, 0);
// A phone held upright: stand a little further back. From the wide window's distance she filled the band of sea above
// the Set sail card with no air under her, and at sea she spanned most of the screen's width.
if (window.innerWidth < 700 && window.innerHeight > window.innerWidth) camera.position.sub(controls.target).multiplyScalar(1.3).add(controls.target);
const atmos = new Atmosphere(renderer, scene, camera);
// The picture's quality (src/helm/autoQuality.ts): ?quality= for tests, else the player's pick, else
// Low on software graphics, else Medium, stepping down to Low once under the goal card if too slow.
let storedLevel: string | null = null;
try {
  storedLevel = localStorage.getItem(PREF_KEY);
} catch {
  /* private mode: nothing remembered */
}
const qstat = {
  ...startLevel(location.search, storedLevel, atmos.software),
  median: NaN,
  typical: NaN,
  frames: 0,
  stepped: false,
  /** Why it stepped down: "goal" (timed under the goal card) or "later" (the watch since: practice, a long session). */
  steppedBy: "" as "" | "goal" | "later",
  /** The watch's last window, typical frame (ms). */
  watchTypical: NaN,
};
/** Geometry is built once: Low builds the light versions, Medium and High the full ones. */
const quality = qstat.level === "low" ? "low" : "high";
const sea = new Sea(quality);
scene.add(sea.mesh);
const clouds = new Clouds(quality, true);
scene.add(clouds.group);
const rain = new Rain();
scene.add(rain.mesh);
// Real land near the boat (Bay mouth, Annapolis, the Azores, Lisbon), when it's in range.
let land: NearbyLand | null = null;
void NearbyLand.create(quality).then((n) => {
  land = n;
  page.landKnown = n.known;
  scene.add(n.root);
  if (dock && !n.has("annapolis")) endDock(); // no Annapolis on this copy of the site: the open sea, as before
});
/** How far the view reaches now (m): out to LAND_HORIZON while land is about, eased. */
let reach = HORIZON;
// Calm water mirrors the land and the boat.
const mirror = new Mirror(quality === "high" ? 0.5 : 0.35);
const bufSize = new THREE.Vector2();
// ?spot=lat,lon puts the boat there before a game starts (for pictures and tests).
const spot = (params.get("spot") ?? "").split(",").map(Number);
const SPOT: [number, number] | null = spot.length === 2 && spot.every(Number.isFinite) ? [spot[0], spot[1]] : null;
/** After a finish at the Lisbon line: the scene moves to the coast the line points at. */
let arrival: [number, number] | null = null;
/** Seconds into the finish scene's shot, and whether it is held still (reduced motion). */
let arrivalT = 0;
let arrivalStill = false;
let arrivalHeld: [number, number] | null = null;
const bands = new RainBands();
scene.add(bands.mesh);
// Other ships, where the real traffic is (loaded in the background; none until it is).
let traffic: Traffic | null = null;
void Traffic.load().then((tr) => {
  traffic = tr;
  scene.add(tr.root);
});
// Dolphins, whales and seabirds, as often as they're met where the boat is (wildlife.json, from OBIS).
let wildlife: Wildlife | null = null;
void Wildlife.load().then((w) => {
  wildlife = w;
  scene.add(w.root);
});
// Hidden: one of each animal, built and drawn behind the Set sail card (warmShaders), so the first
// animals met don't build their shaders mid-voyage.
scene.add(standIns());
// And one ship: the first ship met built 4 shaders a couple of seconds after Set sail.
scene.add(shipStandIn());
const spray = new Spindrift(quality === "high" ? 5000 : 2000);
scene.add(spray.points);
const sprayBuf = new THREE.Vector2();
const place: Placement = { x: 0, z: 0, yaw: 0 };
// The boat you sail: our kayak, or a stock boat when the simulator offers one (the
// game's replay names it, e.g. "31 ft cruiser").
let spec: BoatSpec = KAYAK;
const HULL: Partial<Record<string, HullParams>> = {
  kayak: KAYAK_V4,
  revc: RANDOLPH_REVC,
  revb: RANDOLPH_REVB,
  reve1: RANDOLPH_REVE1,
  ...STOCK_HULL,
};
let hull: HullParams = KAYAK_V4;
let motion = new BoatMotion(hull, place);
let model: BoatModel | null = null;
let wake: Wake | null = null;
let propWash: PropWash | null = null;
let contact: Contact | null = null;
/** A wet boat in rain and spray, soaked after a knockdown (boats/wet.ts; it was only on the old Watch page). */
let wet: Wetness | null = null;
/** Water pouring off the deck as she comes back up from a knockdown (drain.ts; also from the old Watch page). */
let drain: Drain | null = null;
/** When a knockdown's water pours off her deck (page clock, s): as she rises, from the ride's own timing. */
let pourAt = Infinity;
let ride: ShortWaveRide | null = null; // the short waves, felt for the picture only
let seaLevel: "low" | "high" = quality;
/** Draw at a level: its resolution, glow and sea mesh. The boats keep the geometry they were built with. */
function applyLevel(l: Level): void {
  qstat.level = l;
  const q = levelSettings(l, window.devicePixelRatio, atmos.software);
  renderer.setPixelRatio(q.ratio);
  atmos.setPixelRatio(q.ratio);
  atmos.setBloom(q.bloom);
  if (q.sea !== seaLevel) {
    seaLevel = q.sea;
    sea.setQuality(q.sea);
  }
  const sel = document.getElementById("picq") as HTMLSelectElement | null;
  if (sel) sel.value = l;
}
applyLevel(qstat.level);
/** Times the frames under the goal card, once, while the level is still the automatic one. */
const judge = new FrameJudge();
let judging = false;
/** And after it, or with no goal card at all (practice, a challenge, watching), the watch that keeps
 * timing while the level is automatic: a computer that turns slow later still steps down, once. */
const slowWatch = new SlowWatch();
// The player's own pick (the keys panel): it wins from now on, and is remembered.
$<HTMLSelectElement>("picq").value = qstat.level;
$<HTMLSelectElement>("picq").addEventListener("change", (e) => {
  const v = (e.currentTarget as HTMLSelectElement).value;
  if (!isLevel(v)) return;
  judging = false;
  qstat.source = "player"; // the watch stops too: the player's pick is never changed for them
  applyLevel(v);
  try {
    localStorage.setItem(PREF_KEY, v);
  } catch {
    /* private mode: for this visit only */
  }
});
function buildBoat(): void {
  if (model) {
    scene.remove(model.root);
    model.dispose();
  }
  if (wake) {
    scene.remove(wake.points);
    wake.dispose();
  }
  if (contact) {
    scene.remove(contact.collar, contact.spray);
    contact.dispose();
  }
  if (propWash) {
    scene.remove(propWash.mesh);
    propWash.dispose();
    propWash = null;
  }
  wet?.forget();
  wet = null;
  if (drain) {
    scene.remove(drain.group);
    drain.dispose();
    drain = null;
  }
  // The Randolph boat's detailed model loads when she is first built (boats/model.ts): swap it in when it arrives.
  if (spec === RANDOLPH && !hasDetailedRandolph()) void loadRandolphModel().then((ok) => ok && spec === RANDOLPH && buildBoat());
  model = BUILDERS[spec.key](quality);
  paintMine(model); // the player's own paint, looks only (boats/paintApply.ts)
  reflectable(model.root);
  contact = new Contact(model.form, spec, quality, model.root);
  ride = new ShortWaveRide(spec.length, spec.beam, contact.bow[0], model.stern.x);
  contact.surface = (c, x, z, t) => sea.surfaceAt(c, x, z, t);
  // The foam line fits single hulls the size of ours or bigger; not the twin hulls or the little Randolph boat.
  contact.collar.visible = contact.spray.visible = !model.twinHull && spec !== RANDOLPH;
  wake = new Wake(quality, spec.cruiseSpeed, spec.beam, model.stern.x);
  wake.surface = (c, x, z, t) => sea.surfaceAt(c, x, z, t);
  scene.add(model.root, wake.points, contact.collar, contact.spray);
  wet = new Wetness(model.root); // after the paint: the dry look it keeps is her painted one
  drain = new Drain(model.form, spec);
  drain.group.visible = !model.twinHull; // the deck edge is one centred hull's
  scene.add(drain.group);
  // A boat with motors: the churned trail astern of each running propeller (M5: a dead motor visibly stops).
  if (model.gear.props.length) {
    propWash = new PropWash(model.gear.props.length);
    scene.add(propWash.mesh);
  }
  placeDeckLight();
}

// Night (Leo's review, #334): the sky stays as dark as the night really is, but the boat's
// own light (its all-round or masthead lantern) falls on its deck and on the foam beside it,
// so you can still see your boat. Only your boat: a light per ship would cost every
// material a light. Off by day (NAV_NIGHT is 0), so daytime looks exactly as before.
const deckLight = new THREE.PointLight(0xfff0d8, 0, 6, 2);
deckLight.name = "deck_light";
// The light itself stays in the scene, always: three builds every shader for the lights it can see,
// so a light that came and went with the boat (hidden behind the Set sail card, shown when she sails)
// rebuilt every shader each time, a freeze of a second or more (Omar's speed list, 14 Nov). It follows
// deckLamp, which rides on the boat, and is dark while she is hidden, and by day.
scene.add(deckLight);
const deckLamp = new THREE.Object3D();
deckLamp.name = "deck_lamp";
/** Whether o and all it hangs from are shown, in the scene. */
const shownInScene = (o: THREE.Object3D | null): boolean => {
  for (; o; o = o.parent) if (!o.visible) return false; else if (o === scene) return true;
  return false;
};
/** Candela at full night, and the lamp's light on the foam right beside it (falling away
 *  with distance, FOAM_LAMP_UNIFORMS): tuned on the kayak at 1 AM, moonless. */
const DECK_CD = 3.2;
const FOAM_AT_NIGHT = 0.3;
/** A yacht's low deck lamp reaches this far (m): her deck, not her sails (at 5 m and twice as bright it lit the sail's foot warm; Elena, 14 Nov: sails a dim cool grey at night). */
const YACHT_DECK_REACH_M = 3.2;
const lampW = new THREE.Vector3();
/** A lantern higher than this (m) is a masthead light, not a deck lantern. */
const MASTHEAD_LAMP_M = 5;
/** The deck light is a low cockpit lamp (a yacht with a masthead lantern). */
let deckYacht = false;
function placeDeckLight(): void {
  if (!model) return;
  deckLamp.removeFromParent();
  const nav = model.root.getObjectByName("nav_lights");
  const lamp = nav?.children[0];
  // On a yacht the lantern is at the masthead, 12 m+ up: there it floodlit the sail like a searchlight
  // (Ines, 12 Nov), and a quarter of the way up it lit the sail from inside. Keep it low, a cockpit
  // lamp just over the deck, short-ranged, so the sails stay a faint shape at night.
  const up = lamp ? model.root.worldToLocal(lamp.getWorldPosition(new THREE.Vector3())).y : 0;
  deckYacht = !!(nav && lamp && up > MASTHEAD_LAMP_M);
  if (deckYacht) {
    deckLamp.position.set(0, up * 0.1, 0);
    model.root.add(deckLamp);
  } else if (nav && lamp) {
    deckLamp.position.copy(lamp.position);
    nav.add(deckLamp);
  } else {
    const box = new THREE.Box3().setFromObject(model.root);
    deckLamp.position.set(0, box.max.y + 0.1, 0);
    model.root.add(deckLamp);
  }
  deckLight.distance = deckYacht ? YACHT_DECK_REACH_M : 6 * Math.max(1, spec.length / KAYAK.length);
}
/** Sail the boat the game names ("" our kayak, "revc"/"revb" for a Boatyard design on our model of the
 *  Randolph boat, or a stock id); stand the camera back for a bigger one. */
function useBoat(base: string): void {
  const k = isStock(base) ? base : null;
  const next = k ? STOCK[k] : base === "revc" || base === "revb" || base === "reve1" ? RANDOLPH : KAYAK;
  const nextHull = HULL[base] ?? KAYAK_V4;
  if (next === spec && nextHull === hull) return;
  const scale = (b: BoatSpec) => THREE.MathUtils.clamp(b.length / KAYAK.length, 1, 3.4);
  const off = camera.position.clone().sub(controls.target).multiplyScalar(scale(next) / scale(spec));
  controls.target.y += (scale(next) - scale(spec)) * 2.2;
  camera.position.copy(controls.target).add(off);
  controls.minDistance = 1.5 * scale(next);
  spec = next;
  hull = nextHull;
  motion = new BoatMotion(hull, place);
  buildBoat();
  if (k && !hasDetailedStock(k)) void loadStockModel(k).then((ok) => ok && spec.key === k && buildBoat());
}
buildBoat();
// A new paint (the "Your boat" picker): repaint her where she floats, without a rebuild.
onMyBoatChange(() => {
  if (!model) return;
  wet?.forget(); // dry her, so the new paint is the dry look the next Wetness keeps
  paintMine(model);
  wet = new Wetness(model.root);
});
let modelsIn = false; // the detailed boats have loaded (or failed to): the shader warm-up waits for them
void loadDetailedModels().then((ok) => {
  if (ok) buildBoat();
  modelsIn = true;
});
const live = new LiveSea(undefined, { n: quality === "high" ? 24 : 16, smoothing: 0.4 });
// The real mix of wind sea and swells where they're deployed (Priya's sea-state
// files): crossed seas, as the open Atlantic usually has (Elena).
const seaFeed = new SeaStateFeed();
void seaFeed.init();
/** The 2020 launches the launch list names by number (the simulator's launch_index), at 12Z. */
const LAUNCH_DAYS = ["2020-04-01", "2020-04-15", "2020-05-01", "2020-05-15", "2020-06-01", "2020-06-15"];
/** When the chosen launch starts: the sea behind the start card is that day's. */
function launchTime(): Date | null {
  const v = ($("launch") as HTMLSelectElement | null)?.value ?? "";
  const day = /^\d+$/.test(v) ? LAUNCH_DAYS[Number(v)] : /^\d{4}-\d\d-\d\d$/.test(v) ? v : undefined;
  return day ? new Date(`${day}T12:00:00Z`) : null;
}
/** Where the boat is dropped (the start card's sea): 100 km ESE of the Bay mouth. */
const DROP: [number, number] = DROP_POINT; // helm/today.ts: the one drop point, shared with the Set sail card
let flowStw = 0; // the boat's speed through the water last frame (m/s)
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  atmos.setSize(window.innerWidth, window.innerHeight);
  chartDirty = true;
  if (lastForecast) drawForecast($<HTMLCanvasElement>("fc"), lastForecast, startMs);
});

// ---------- the game ----------
const sandboxBase = new URL(params.get("sandbox") ?? "./sandbox/", location.href).href;
// Watch a voyage on this same screen (M2 "One sailing screen", R1): helm.html?watch=<launch day,
// or a file the voyages index names>, or the Boatyard's ?replay=<file>. The recorded voyage
// stands in for the simulator (src/helm/watchSource.ts), so the clock, the chart and the strip
// run as they do when you sail. Nothing to steer, and no second boat.
const WATCH = !params.get("g") && (params.has("watch") || params.has("replay"));
/** The recorded voyage a watch link asks for: only files this site's index names, or a replay on this site's own origin. */
async function loadWatched(): Promise<Replay> {
  const file = params.get("replay");
  if (file) return loadReplay(".", file.replace(/^\.\//, ""));
  const base = params.get("data") ?? "./voyages";
  const v = pickVoyage(params.get("watch") ?? "", await loadIndex(base));
  if (!v) throw new Error("there are no voyages to watch on this copy of the site");
  return loadReplay(base, v.file);
}
// "Race it" on this same screen (M2, R3): helm.html?race=<a>,<b>&launch=<0..5>. Two boats, the same
// launch and weather, run by the race's own simulator worker (src/helm/raceSource.ts); boat A sails
// where your boat does and boat B where the ghost does. Nobody steers.
const RACE = !params.get("g") && !WATCH && params.has("race");
/**
 * "Watch from" a real coast (?place=pico with ?watch=; the old Watch page's "Sail past a real coast"): the
 * boat is drawn just off that coast, in her voyage's own wind and waves, with the land around her. The
 * chart, the strip and the clock still follow her real voyage. Annapolis harbour is left out (whoSteers.ts SCENERY).
 */
const VISIT = WATCH && params.get("place") !== "annapolis" ? (PLACES[params.get("place") ?? ""] ?? null) : null;
let visitAimed = false;
/** Nobody at the helm: a watched voyage or a race. No orders, no wheel, no calls. */
const SPECTATE = WATCH || RACE;
const raceMine = (): Record<string, string> | null => {
  const m = loadMyBoat();
  return m ? Object.fromEntries(Object.entries(m.choices).map(([k, v]) => [k, String(v)])) : null;
};
const game = new HelmGame(
  sandboxBase,
  WATCH
    ? () => watchWorker(loadWatched, (info) => (page.watch = info))
    : RACE
      ? () => raceWorker(() => new Worker(new URL("./race/worker.ts", import.meta.url), { type: "module" }), racePick(params.get("race") ?? "", params.get("launch"), raceMine()), (info) => (page.race = info))
      : undefined,
);
let startMs = 0;
let hour = 0; // shown voyage hour
let shownTo = 0; // hour the animation is heading for
/** Over for the person at the screen: when only watching, not until the picture reaches the last row (helm/timebar.ts). */
const done = (): boolean => voyageDone(!!page.status?.over, SPECTATE, hour, shownTo);
let watch: "boat" | "ghost" = "boat";
let busy = false;
let order: Heading = "auto"; // every game starts on the ghost's own autopilot (#327)
/** The power before a "Push" call raised it, to put back when she is handed back to the autopilot. */
let powerBeforePush: number | null = null;
let mode: Mode = "hands_on";
/** Base mode: the dial and slider make a draft until it's sent. */
let draft = false;
const shared = params.get("g");
/** Your own saved crossing coming back ("Continue your voyage", M3): it opens like a shared
 * game, sailed again from its code, but it is yours, so the calls and the ending are too. */
const RESUMED = !!shared && params.get("continue") === "1";
/** Set for one reload when a saved voyage wouldn't open, so the Set sail card can say why. */
const LOST_KEY = "boatsim.helm.lostvoyage";
/** A game someone else shared with you. */
const THEIRS = !!shared && !RESUMED;
/** The title's one-click Set sail (F1): helm.html?sail. */
// Not with a voyage already at sea: a reload of a first crossing (its address keeps ?sail) would start a new
// one over it without asking. The card comes up, with Continue your voyage and its question.
const ONE_CLICK = params.has("sail") && !shared && !params.has("practice") && !SPECTATE && !loadVoyage();
/** Nobody has played in this browser before (helm/guide.ts), asked before this page saves anything. A first
 *  crossing gets one plain tip at a time in place of the open orders drawer. ?guide=1 forces it, ?guide=0 never. */
const NEWCOMER = params.get("guide") === "1" || (params.get("guide") !== "0" && isNewcomer());
/** A first crossing was begun here and its tips are not all shown yet (a reload, or Continue your voyage): the rest still come. */
const LEARNING = !NEWCOMER && params.get("guide") !== "0" && isLearning() && !finishedACrossing();
// Weather challenges (challenge-data release, copied to public/challenges/).
const challengesBase = new URL(params.get("challenges") ?? "./challenges/", location.href).href;
let challenges: Challenge[] = [];
const challengesReady = loadChallenges(challengesBase).then((list) => {
  challenges = list;
  showChallenges();
});
// Ports to start from (public/ports.json): the picker stays hidden without the file,
// and for a shared game, which carries its own start.
void loadPorts(new URL(params.get("ports") ?? "./ports.json", location.href).href).then((list) => {
  page.ports = list.length;
  if (!list.length || shared) return;
  const sel = $<HTMLSelectElement>("port");
  for (const p of list) {
    const o = document.createElement("option");
    o.value = p.id;
    o.textContent = portName(p, list);
    sel.appendChild(o);
  }
  $("portpick").hidden = false;
  const hint = () => {
    const p = list.find((q) => q.id === sel.value);
    $("porthint").textContent = p ? portHint(p, list) : "The usual start: our support boat drops her here, then heads home.";
  };
  sel.addEventListener("change", hint);
  sel.addEventListener("change", showProloguePick);
  hint();
  showProloguePick();
});
/** The chosen challenge, if any (a shared link names it with ?c=). */
function chosenChallenge(): Challenge | undefined {
  const id = shared ? params.get("c") : $<HTMLSelectElement>("challenge").value;
  return challenges.find((c) => c.id === id);
}
let power = 0.25; // the autopilot cruises at 25 W of its 100
let maxW = 100; // full drive power, W (the simulator says, once there is an order)
/** A sailboat's own orders (#242): a sail plan and the engine; null lets the boat decide. */
let sailOrder: string | null = null;
let previewKey = ""; // the order the live preview shows (#330)
let previewTimer = 0;
let engineOrder: boolean | null = null;
let lastForecast: Awaited<ReturnType<HelmGame["forecast"]>> | null = null;
let chart: Chart | null = null;
let chartDirty = true;
let shownEvents = { boat: 0, ghost: 0 };
const page = {
  /** How wet the boat looks (0 dry .. 1 soaked) and how many knockdowns have drained off her deck (for tests). */
  wet: 0,
  drains: 0,
  /** The picture's level, where it came from, and the timed median frame (ms) if it was judged (for tests). */
  quality: qstat,
  ready: false,
  /** Her boat is on screen (behind the Set sail card she waits for her shaders first; for tests). */
  boatShown: false,
  /** Which mode the one sailing screen is in (M2): you at the helm, a recorded voyage, or a race. */
  view: (WATCH ? "watch" : RACE ? "race" : "helm") as "helm" | "watch" | "race",
  /** A race's two boats (their names, the helm's keys for their models) and its launch, once it has started. */
  race: null as RaceInfo | null,
  /** A watched voyage, whole (its length, boat and ending), once its file is in; the rows so far are game.boat. */
  watch: null as WatchInfo | null,
  /** Weather forced for pictures and tests (Iris): wind (m/s) and wind-sea height Hs (m); -1 leaves it to the data. */
  force: { wind: -1, hs: -1, skyHours: 0, failed: [] as string[] },
  busy: false,
  /** A "Your call" card is on its way: the clock is stopped and the picture is playing on to it. */
  callComing: false,
  stops: [] as Stop[],
  card: null as Card | null,
  /** Whether each boat crossed the race's start line, for the results card. */
  started: { me: true, ghost: true },
  /** Where the finished build stands on Results: "board", "odds" or "none" ("" until shown; for tests). */
  standing: "" as "" | "board" | "odds" | "none",
  status: null as Status | null,
  /** Every shader queued behind the Set sail card is built, her boat's too (for the speed guard, tests/speedguard.mjs). */
  warmed: false,
  frames: 0,
  /** Where the lens has slid the boat (fractions of the screen; Leo's plan item 1). */
  third: [0, 0] as number[],
  /** The sky guide when watching: the compass bearing the camera looks along, and whether it's tipped up (for tests). */
  sky: null as { view: number; lookUp: boolean } | null,
  /** The voyage hour the picture shows, and the hour the simulator has reached (for tests). */
  hour: 0,
  simHour: 0,
  error: "",
  /** Base mode orders sent (accepted or not), and the last share link (for tests). */
  orders: [] as OrderResult[],
  share: "",
  /** The last live order preview shown (#330), for tests. */
  preview: null as Preview | null,
  /** Decisions the game stopped for (#328): which, and on what day (for tests). */
  decisions: [] as { kind: string; day: number; asked?: boolean }[],
  /** The open call's forecast lines and stakes (Game.outlook), for its map; null when none. */
  outlook: null as Outlook | null,
  /** Each route check (#10): when it looked, the best heading and its forecast gain (km), asked or not. */
  routeChecks: [] as { day: number; best: number; gain: number; turn: number; asked: boolean }[],
  /** The challenge being sailed, if any (for tests and share links). */
  challenge: "",
  /** The challenge a link preselected (?challenge=, from the Sea page's "Sail this sea"); "" = none. */
  asked: "",
  /** The port the game started from ("" = the usual drop), and how many the picker offers. */
  startPort: "",
  ports: 0,
  /** Points of interest: how many loaded, and the ids the track has reached (in order). */
  pois: { loaded: 0, shown: [] as string[] },
  /** Real land in view: the place, how far off its box (km), buildings and trees; and the view's reach (m). */
  land: { place: "", km: Infinity, buildings: 0, trees: 0, squares: 0, landmarks: 0 } as NearbyLand["shown"],
  /** Practice sailing: true once the Bay's depths are known to be on this copy of the site (Annapolis courses offered). */
  practiceBay: false,
  /** The time-trial ghost: shown, and how far off (m). */
  ghost: { shown: false, m: 0 },
  /** The other boat in a race, on the water: drawn or not, how far off she is (m), and her compass bearing from your boat. */
  rival: { shown: false, m: 0, bearing: 0 },
  /** In a race: the player chose "Follow <the other boat> to the end", so she now sails in your boat's place. */
  followed: false,
  reach: HORIZON,
  /** How many places' land files this copy of the site has (-1 until known). */
  landKnown: -1,
  /** "" on the open sea; "tied" alongside the pier before a crossing; "leaving" on her way out. */
  dock: "",
  /** A first crossing, with its tips (helm/guide.ts). */
  guided: false,
  /** The on-board view is up (helm/onboard.ts). */
  onboard: false,
  /** How strongly the sea mirrors the land and boat now (0 off .. 1 calm). */
  mirror: 0,
  /** True when the view shows the arrival off Lisbon. */
  arrival: false,
  /** True once she is coming alongside (or lies) at the dock in Cascais, after the finish. */
  landing: false,
  /** Where the picture has her at the dock in Cascais ([lat, lon]; null elsewhere), for tests. */
  landingAt: null as [number, number] | null,
  /** The finish scene's shot: where the cape and the boat sit across the frame, -1 left .. 1 right (for tests). */
  arrivalShot: null as { cape: number; boat: number } | null,
  /** Where the finish banner was put, and how much of the boat or the cape it still covers in square pixels (0 when clear; for tests). */
  arrivalBanner: null as { where: string; covers: number } | null,
  /** Play the finish scene now, as after a crossing of `days`, for `seconds` (for pictures and tests). */
  arrive: (days = 59.3, seconds = ARRIVAL_S) => arrivalScene({ boat: { days }, margin_days: null } as Card, seconds),
  /** For tests and pictures: the arrival at the dock in Cascais, as after a finish. */
  comeAlongside: () => landingScene(),
  /** "arrival" while the finish scene plays, before the results card (for tests). */
  scene: "",
  /** Look the given compass bearing past the boat (for pictures and tests). */
  aim: (bearing: number) => aimAt(bearing),
  /** Spindrift blown off the crests, 0..1 (force 8 and up), and rain curtains in view. */
  spindrift: 0,
  bands: 0,
  wildlife: { dolphins: 0, whales: 0, birds: 0, nearest: Infinity, bearing: 0, known: false } as Wildlife["shown"],
  ships: { ships: 0, inSight: 0, nearest: Infinity, bearing: 0, kinds: { container: 0, tanker: 0, bulk: 0, fishing: 0 } } as Traffic["shown"],
  /** The wreck showing through the water below, if any (its id). */
  wreck: "",
  /** The boat the game sails: the simulator's base ("" our kayak, "revc", a stock id) and the 3D model's key (for tests). */
  get sailing() {
    return { base: game.boatBase, spec: spec.key };
  },
  /** How fast time runs, in voyage hours per second (0 = paused). */
  clock: 0,
  /** The last run's stop reason (for tests). */
  get lastStop(): Stop | null {
    return this.stops.at(-1) ?? null;
  },
};
/** For pictures and reviews: where the camera looks from and at, and where the boat is, in world metres. */
(page as unknown as { camView: () => { cam: number[]; target: number[]; boat: number[] | null } }).camView = () => {
  const r = (v: THREE.Vector3) => v.toArray().map((x) => Math.round(x * 10) / 10);
  return { cam: r(camera.position), target: r(controls.target), boat: model ? r(model.root.getWorldPosition(new THREE.Vector3())) : null };
};
/** For pictures and reviews: the boat's on-screen box now, in pixels of the canvas (hull, mast and all). */
(page as unknown as { boatBox: () => { w: number; h: number; x: number; y: number } | null }).boatBox = () => {
  if (!model) return null;
  const b = new THREE.Box3().setFromObject(model.root);
  const lo = new THREE.Vector2(Infinity, Infinity);
  const hi = new THREE.Vector2(-Infinity, -Infinity);
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(camera);
    lo.min(new THREE.Vector2(p.x, p.y));
    hi.max(new THREE.Vector2(p.x, p.y));
  }
  const W = renderer.domElement.width;
  const H = renderer.domElement.height;
  return { w: Math.round(((hi.x - lo.x) / 2) * W), h: Math.round(((hi.y - lo.y) / 2) * H), x: Math.round(((lo.x + hi.x) / 4 + 0.5) * W), y: Math.round((0.5 - (lo.y + hi.y) / 4) * H) };
};
(window as unknown as { __helm: typeof page }).__helm = page;

game.onProgress = (t) => {
  $("busytext").textContent = t;
  // The one-click start says one plain thing while it loads, with how far along (F1/F2).
  const pct = /(\d+)%/.exec(t)?.[1];
  $("loadtext").textContent = ONE_CLICK ? `Getting the weather ready…${pct ? ` ${pct}%` : ""}` : t;
};
// Load the simulator while the player reads the start card, so Set sail starts at once (#322).
void (WATCH ? game.warm() : sandboxThere(sandboxBase).then((ok) => (ok ? game.warm() : undefined)));

const compass = new Compass($<HTMLCanvasElement>("dial"), (deg) => setOrder(deg));
// The sailing screen's panels (src/helm/hud.ts): strip, drawer, corner map, toasts.
const hud = new Hud({
  mapResized: () => {
    chartDirty = true;
  },
  forecastOpened: () => {
    if (lastForecast) drawForecast($<HTMLCanvasElement>("fc"), lastForecast, startMs);
  },
  keysOff: () => !page.ready || done(),
});

function rep(which = watch): Replay | null {
  return which === "boat" ? game.boat : game.ghost;
}

function setBusy(b: boolean, text = ""): void {
  busy = b;
  page.busy = b;
  document.body.classList.toggle("busy", b);
  $("busytext").textContent = text;
  for (const el of Array.from(document.querySelectorAll<HTMLButtonElement>(".needs-idle"))) el.disabled = b || !!page.status?.over;
}

function fail(e: unknown): void {
  const msg = e instanceof Error ? e.message : String(e);
  page.error = msg;
  console.error(e);
  note(`The simulator stopped: ${msg}`, "Error", TONE_COLOUR.bad);
  setBusy(false);
}

// ---------- no link (Maya, 12 Nov) ----------
// The boat is unmanned: once its main box (with the satellite modem in it) dies, or the
// satellite link goes silent for good, nothing from base reaches it. The orders drawer locks
// with the reason; the clock and the camera keep working, and you watch the backup box sail.
const NO_LINK_WORDS: Record<string, string> = {
  main_box: "The main computer has failed, and the satellite link went with it. Your orders can't reach her any more. The backup steers her east on the stored route.",
  comms_silent: "The satellite link has gone silent for good. Your orders can't reach her any more. She sails on with the last order she heard.",
};
/** The drawer's banner, after "No link.": what you can still do (Leo, Elena). */
const NO_LINK_BANNER: Record<string, string> = {
  main_box: "She can't hear you now. The backup steers her east on her own. Watch, or jump ahead to see how she does.",
  comms_silent: "She can't hear you now. She sails on with the last order she heard. Watch, or jump ahead to see how she does.",
};
/** The log event that cuts the link, if this one does: its toast is the no-link toast (one toast, not two). */
function linkCutBy(e: ReplayEvent): string | null {
  // A sailboat has one box and no backup: its own words (describeEvent) say so.
  if (e.kind !== "part_failed" || document.body.classList.contains("sailboat")) return null;
  const { part } = failedPart(e);
  return part === "electronics_main" ? "main_box" : part === "comms_silent" ? "comms_silent" : null;
}
/** The lost link is the news: older toasts (a stale battery figure) leave so it stands alone (Ines). */
function noteAlone(text: string, when: string, colour: string): void {
  for (const el of Array.from(document.querySelectorAll<HTMLElement>("#notes .note:not(.out)"))) hud.dropToast(el);
  note(text, when, colour);
}
/** Link-cutting events already told by the note of the pause they caused. */
const pausedFor = new Set<number>();
/** Breakdowns the pause's own note has told: no second note for them once the clock runs on. The event itself, not
 * its hour: one wave can break two things at once, and only one of them is in the pause's note (review of #698). */
const toldAtPause = new Set<string>();
const eventKey = (e: ReplayEvent): string => `${e.h}|${e.kind}|${e.detail}`;
/** "You and the ghost · Day 1.5" when the ghost lost it at the same hour (same dice), else "You · Day 1.5". */
function linkLabel(e: ReplayEvent): string {
  const both = (rep("ghost")?.events ?? []).some((o) => Math.abs(o.h - e.h) < 1 && describeEvent(o, "") === describeEvent(e, ""));
  return `${both ? "You and the ghost" : "You"} · Day ${(e.h / 24).toFixed(1)}`;
}
const LOCKED_IDS = ["coach", "dialrow", "powerrow", "power", "sailrow", "preview", "powerhint", "sendrow"];
let linkCut = "";
function lockOrders(why: string, announce: boolean): void {
  if (linkCut) return;
  linkCut = why;
  document.body.classList.add("no-link");
  $("orders").classList.add("locked");
  // Out of reach for the keyboard too, not only the mouse (Lena). The clock and share link stay.
  for (const id of LOCKED_IDS) {
    const el = document.getElementById(id);
    if (el) el.inert = true;
  }
  // What no longer applies goes (Leo): the day-of-this-order preview and the autopilot hint.
  $("preview").hidden = true;
  $("powerhint").hidden = true;
  $("nolink").hidden = false;
  $("nolinktext").textContent = NO_LINK_BANNER[why] ?? "She can't hear you now.";
  $("c-orderv").textContent = "No link";
  $("orders-tab").classList.add("nolink");
  $("orders-tab").querySelector("span")!.textContent = "Orders: no link";
  if (announce) note(NO_LINK_WORDS[why] ?? "Your orders can't reach the boat any more.", `Day ${(shown ?? page.status)!.day.toFixed(1)}`, TONE_COLOUR.bad);
}

/** How many orders have been given this voyage: "ride it out" goes back only if its own was the last (helm/stormCall.ts). */
let orderSeq = 0;
async function setOrder(h: Heading, p = power): Promise<void> {
  if (SPECTATE) return; // a recorded voyage or a race sails itself
  if (linkCut) {
    note("No link: she can't hear you.", `Day ${(page.status?.day ?? 0).toFixed(1)}`, TONE_COLOUR.warn);
    return;
  }
  order = h;
  // Every order counts, whatever it says: the slider and the arrow keys write `order` and `power`
  // before they get here, so "did it change?" cannot be told from them (review of #660).
  orderSeq++;
  if (h === "auto") handBackAsked = false; // the next spell of her own orders is asked about afresh
  // Back on the autopilot after a push: the panel's power goes back to what it was (helm/powerCall.ts).
  p = powerAfter(h, p, powerBeforePush);
  if (h === "auto" && powerBeforePush !== null) {
    powerBeforePush = null;
    $<HTMLInputElement>("power").value = String(Math.round(p * 100));
  }
  power = p;
  if (mode === "base" && page.ready) {
    // From base an order is a satellite message, one a day: draft it, then send.
    draft = true;
    showOrder();
    return;
  }
  showOrder();
  if (!page.ready) return;
  try {
    const r = await game.order(h, p, sailOrder, engineOrder);
    page.status = game.status;
    present();
    if (r.azores_dropped) note("An island is now between her and the Azores route, so the autopilot is going straight for the finish.", `Day ${(page.status?.day ?? 0).toFixed(1)}`, TONE_COLOUR.info);
  } catch (e) {
    fail(e);
  }
}

const dayOf = (iso: string) => (utc(iso) - startMs) / 86400e3;

/** Base mode: send the drafted order. */
async function sendOrder(): Promise<void> {
  if (SPECTATE) return;
  if (busy || !page.ready) return;
  try {
    const r = await game.order(order, power, sailOrder, engineOrder);
    page.status = game.status;
    page.orders.push(r);
    const d = page.status!.day;
    if (r.no_link) {
      lockOrders(r.no_link, true);
    } else if (!r.accepted) {
      note(`Base can send one order a day. The next can go on day ${dayOf(r.next_allowed!).toFixed(1)}; your draft is kept until then.`, `Day ${d.toFixed(1)}`, TONE_COLOUR.warn);
    } else {
      draft = false;
      note(
        r.arrives
          ? `Order sent from base. It waits for the boat's next check-in and reaches it on day ${dayOf(r.arrives).toFixed(1)}, planned from where the boat was at its last report.`
          : "Order sent from base, but the satellite link didn't get it through. Try again tomorrow.",
        `Day ${d.toFixed(1)}`,
        TONE_COLOUR.info,
      );
    }
    present();
  } catch (e) {
    fail(e);
  }
}

let sharing = false;

async function shareLink(): Promise<void> {
  if (busy || !page.ready || sharing) return;
  sharing = true;
  $("sharetext").textContent = "Making the link...";
  try {
    const code = await game.save();
    const url = new URL(location.href);
    url.search = "";
    url.searchParams.set("g", code);
    if (page.challenge) url.searchParams.set("c", page.challenge); // so the link opens the right weather
    page.share = url.href;
    // Show the link at once, as text to select and copy by hand; the clipboard
    // only gets a moment and can't keep the player waiting (#293).
    const field = document.createElement("input");
    field.id = "sharelink";
    field.readOnly = true;
    field.value = url.href;
    field.addEventListener("focus", () => field.select());
    const label = document.createElement("span");
    label.textContent = "Here's the link";
    const tail = document.createTextNode(`: it opens this game at day ${page.status!.day.toFixed(1)}, same weather and luck. `);
    $("sharetext").replaceChildren(label, tail, field);
    if (await copyText(url.href, navigator.clipboard)) label.textContent = "Link copied";
  } catch (e) {
    $("sharetext").textContent = "";
    fail(e);
  } finally {
    sharing = false;
  }
}

// ---------- sky guide when watching (decision L4): the compass strip along the top, "Look up at the sky", labels in the sky ----------
const viewDir = new THREE.Vector3();
const skyProj = new THREE.Vector3();
let lastGuide = 0;
const bearingOf = (v: THREE.Vector3): number => (THREE.MathUtils.radToDeg(Math.atan2(v.x, -v.z)) + 360) % 360;
function skySpan(cls: string, text: string, x: number, colour = ""): HTMLSpanElement {
  const e = document.createElement("span");
  e.className = cls;
  e.textContent = text;
  e.style.left = `${x}px`;
  if (colour) e.style.color = colour;
  return e;
}
function skyGuide(sunEl: number, sunAz: number): void {
  const on = page.ready && document.body.classList.contains("sailing");
  for (const id of ["compass", "lookup", "skylabels"]) $(id).hidden = !on;
  const now = performance.now();
  if (!on || now - lastGuide < 50) return;
  lastGuide = now;
  viewDir.copy(controls.target).sub(camera.position);
  const view = bearingOf(viewDir);
  const night = sunEl < -6;
  const polaris = atmos.starDirs.get("North Star (Polaris)");
  const marks: TapeMark[] = [];
  if (smoothYaw !== null) marks.push([(90 - THREE.MathUtils.radToDeg(smoothYaw) + 360) % 360, "\u25B2 bow", "#ff8a2a"]);
  if (sunEl > -1) marks.push([sunAz, "\u2600 sun", "#ffd166"]);
  if (atmos.moonEl > -1) marks.push([bearingOf(atmos.moonDir), "\u263E moon", "#cfe0ff"]);
  if (night && polaris && polaris.y > 0) marks.push([bearingOf(polaris), "\u2605 North Star", "#ffffff"]);
  $("tape").replaceChildren(...tapeItems(view, $("compass").clientWidth || 420, marks).map((i) => skySpan(i.cls, i.text, i.x, i.colour)));
  // Labels in the sky itself.
  const labels: HTMLSpanElement[] = [];
  const tag = (dir: THREE.Vector3, text: string) => {
    if (dir.y < 0.005) return; // below the horizon
    skyProj.copy(camera.position).addScaledVector(dir, 1000).project(camera);
    if (skyProj.z > 1 || Math.abs(skyProj.x) > 1 || Math.abs(skyProj.y) > 1) return;
    const e = skySpan("", text, (skyProj.x * 0.5 + 0.5) * window.innerWidth);
    e.style.top = `${(-skyProj.y * 0.5 + 0.5) * window.innerHeight}px`;
    labels.push(e);
  };
  if (sunEl > 0) tag(atmos.sunDir, "Sun");
  tag(atmos.moonDir, `Moon (${atmos.moonPhaseName})`);
  if (night && polaris) tag(polaris, "North Star: due north");
  const dubhe = atmos.starDirs.get("Dubhe");
  if (night && dubhe) tag(dubhe, "Big Dipper");
  const belt = atmos.starDirs.get("Alnilam");
  if (night && belt) tag(belt, "Orion's belt");
  $("skylabels").replaceChildren(...labels);
  page.sky = { view, lookUp: lifted };
}
// Look up: the camera orbits the boat, so it can't tilt far above the horizon on its own. Raising the point it
// looks at tips the view up about 20 degrees: horizon near the bottom, about 50 degrees up at the top.
const LIFT = 3.5; // m
let lifted = false;
function setLookUp(on: boolean): void {
  if (on === lifted || (on && (!SPECTATE || cine.on))) return;
  if (on) setOnboard(false, true); // looking up is the circling camera's: step off board first
  lifted = on;
  controls.target.y += on ? LIFT : -LIFT;
  if (on) {
    // Come down near the water and a little way back, so the view tilts up past the boat.
    const off = camera.position.clone().sub(controls.target);
    off.y = 0;
    off.setLength(8);
    camera.position.copy(controls.target).add(off);
    camera.position.y = controls.target.y - LIFT + 0.4;
  }
  controls.maxDistance = on ? 80 : 60;
  // Let the camera sit below the raised point (it still never goes under the water).
  controls.maxPolarAngle = Math.PI * (on ? 0.8 : 0.495);
  // A wider lens while looking up: from the horizon to about 50 degrees up.
  camera.fov = on ? 62 : 45;
  camera.updateProjectionMatrix();
  $("lookup").setAttribute("aria-pressed", String(on));
  $("lookup").textContent = on ? "\u2B07 Back to the boat" : "\u2B06 Look up at the sky";
}
$("lookup").addEventListener("click", () => setLookUp(!lifted));
$("cinebtn").addEventListener(
  "click",
  () => {
    setLookUp(false);
    // Step off board first: the cinematic saves the camera it finds and puts it back when it ends,
    // and it must find (and put back) the camera beside her with its controls on, not the deck's.
    setOnboard(false, true);
  },
  true,
); // the cinematic owns the lens

/** A race (M2 piece S4): both boats by name on the strip's lead cell, the big map's key and its camera pick. A Randolph boat is "(our model)" (B2). */
function raceLook(names: [string, string]): void {
  setRacers(names);
  $("c-lead").title = `${names[0]} against ${names[1]}`;
  const key = document.querySelector<HTMLElement>("#mside .mleg");
  if (key) {
    const dash = (colour: string) => Object.assign(document.createElement("i"), { style: `background:${colour}` });
    key.replaceChildren(dash("#ff8a2a"), names[0], document.createElement("br"), dash("#c8d4e6"), names[1]);
  }
  // The key above them carries the full names ("(our model)" on a Randolph boat, B2); after it the panel uses the short ones.
  $("w-boat").textContent = bareRacer(names[0]);
  $("w-ghost").textContent = bareRacer(names[1]);
  $("r-map").setAttribute("aria-label", `The tracks of ${names[0]} and ${names[1]}`);
}

/** Watching a recorded voyage: the drawer is the compass alone, to read and not to turn, and the strip's cell says who steers. */
function watchLook(): void {
  const orders = $("orders");
  orders.setAttribute("aria-label", "The compass");
  orders.querySelector("h2")!.firstChild!.textContent = "The compass ";
  for (const id of ["c-order", "orders-tab"]) $(id).title = "The compass (O)";
  $("orders-tab").querySelector("span")!.textContent = "Compass";
  $("c-order").querySelector(".l")!.textContent = "steering";
  $("dial").title = "Orange: where the bow points · green: the finish · blue: the wind";
  $("ordertext").textContent = "The autopilot is steering.";
  if (!document.getElementById("dialkey")) {
    const key = Object.assign(document.createElement("div"), { id: "dialkey" });
    for (const [colour, words] of [["#ff8a2a", "where the bow points"], ["#3ddc97", "the finish"], ["#8ab4ff", "the wind"]] as const) {
      const row = document.createElement("div");
      const dash = document.createElement("i");
      dash.style.background = colour;
      row.append(dash, words);
      key.append(row);
    }
    $("ordertext").after(key);
  }
}

function showOrder(): void {
  compass.set({ order });
  $("b-wheel").hidden = !wheelOffered() || wheel.on;
  // From base the bold line is an order, not what she's doing: it reaches her at the next check-in, once sent.
  $("ordernow").textContent = mode === "base" ? (draft ? "Your order (not sent yet)" : "Last order sent") : "Steering now";
  // On the autopilot or the route the order is wherever the bow points, so the two lines are one: don't name a line that can't be seen.
  $("dk-bow").hidden = order === "auto" || order === "route";
  $("ordertext").textContent =
    order === "auto"
      ? WATCH ? "The autopilot is steering." : "Autopilot steering, like the ghost"
      : order === "finish"
        ? "Aiming at the finish"
        : order === "route" ? "Following the route" : `Steering ${String(Math.round(order)).padStart(3, "0")}°${mode === "base" || WATCH ? "" : ", until you change it"}`;
  $("c-orderv").textContent = linkCut ? "No link" : document.body.classList.contains("at-wheel") ? "At the wheel" : order === "auto" ? "Autopilot" : order === "finish" ? "To the finish" : order === "route" ? "The route" : `Steer ${String(Math.round(order)).padStart(3, "0")}°`;
  $("b-auto").setAttribute("aria-pressed", String(order === "auto"));
  $("b-auto").textContent = order === "auto" ? "Autopilot" : "Hand back to the autopilot";
  $("b-auto").hidden = mode === "base"; // base can't hand the boat to the ghost's autopilot
  $("b-finish").setAttribute("aria-pressed", String(order === "finish"));
  // On autopilot the autopilot sets its own power, as it does for the ghost.
  $<HTMLInputElement>("power").disabled = order === "auto";
  $("b-route").setAttribute("aria-pressed", String(order === "route"));
  const s = page.status;
  if (s && s.order.power > 0) maxW = s.power_w / s.order.power;
  const w = Math.round(power * maxW);
  // No power to set: only the wind drives her (the drone, the dinghy), or her crew rows at its own pace.
  document.body.classList.toggle("wind-only", s?.drives === false);
  const yacht = isStock(spec.key); // a stock boat: the power is its engine's
  $("powerlabel").textContent = yacht ? "Engine power" : "Motor power";
  $("powerhint").textContent = order === "auto"
    ? "The autopilot sets its own power, as it does for the ghost. Pick another order to set yours."
    : yacht
    ? "On Auto the boat motors only in a calm. The tank holds about 15 hours of diesel; once it's empty the boat waits for wind."
    : "The autopilot cruises at 25%. More is faster, but the sun has to refill the battery, and at empty the motors stop until it does.";
  const pct = `${Math.round(power * 100)}%`;
  $("powertext").textContent = yacht
    ? power === 0 || engineOrder === false
      ? "Off: sails only"
      : engineOrder
        ? `${pct}, running whatever the wind`
        : `${pct} in a calm; sails otherwise`
    : power === 0
      ? "Motors off: drifting"
      : `${pct} power, about ${w} W`;
  showSailOrders();
  $("sendrow").hidden = !(mode === "base" && page.ready);
  if (mode === "base") {
    const sent = page.status?.order;
    $("sendtext").textContent = draft ? "Not sent yet: base sends one order a day." : sent ? "This is the last order base sent." : "";
    $("send").textContent = draft ? "Send this order from base" : "Sent";
    ($("send") as HTMLButtonElement).disabled = !draft || busy;
  }
  schedulePreview();
}

// ---------- live order preview (#330) ----------
// Under the controls: what this order would do over the next day. A copy of your boat
// sails it in today's forecast (never the true weather: the ghost only sees forecasts)
// and is thrown away (Game.preview): the simulator's own numbers, no breakdowns or knockdowns. Hands on only. While time
// runs it updates when the order changes; paused, also as the days go by.
function schedulePreview(): void {
  const el = $("preview");
  if (mode !== "hands_on" || !page.ready || page.status?.over) {
    el.hidden = true;
    previewKey = "";
    return;
  }
  const key = `${order}|${power.toFixed(2)}|${sailOrder}|${engineOrder}|${rate > 0 ? "" : Math.floor((page.status?.day ?? 0) * 4)}`;
  if (key === previewKey) return;
  previewKey = key;
  clearTimeout(previewTimer);
  previewTimer = window.setTimeout(async () => {
    const p = await game.preview(order, power, sailOrder, engineOrder).catch(() => null);
    if (key !== previewKey) return; // the order changed again meanwhile
    page.preview = p;
    el.hidden = !p;
    if (p) el.textContent = previewText(p);
  }, 250);
}

function previewText(p: Preview): string {
  const kn = p.stw * 1.943844;
  const km = Math.round(p.km);
  const soc = Math.round(p.soc * 100);
  const when = p.hours >= 23.5 ? "On today's forecast, a day of this order" : `On today's forecast, in ${Math.round(p.hours)} hours of this order`;
  const end: Record<string, string> = { arrived: "you would reach the finish", aground: "you would run aground", left_data_box: "you would sail off our weather map" };
  if (p.outcome !== "at_sea" && end[p.outcome]) return `${when}, ${end[p.outcome]}.`;
  const prog = km > 0 ? `${km.toLocaleString()} km closer to the finish` : km < 0 ? `${(-km).toLocaleString()} km further from the finish` : "no closer to the finish";
  const left = page.status?.boat.km_to_finish ?? 0;
  const pace = km > 5 && p.hours >= 23.5 ? ` (about ${Math.round(left / km)} days to go at that pace)` : "";
  return `${when}: about ${kn.toFixed(1)} kn (${(kn * 1.852).toFixed(1)} km/h), battery ${soc > 0 ? "+" : soc < 0 ? "−" : "±"}${Math.abs(soc)}%, ${prog}${pace}.`;
}

function bearing(a: [number, number], b: [number, number]): number {
  const [la1, lo1] = a.map((v) => (v * Math.PI) / 180);
  const [la2, lo2] = b.map((v) => (v * Math.PI) / 180);
  const y = Math.sin(lo2 - lo1) * Math.cos(la2);
  const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(lo2 - lo1);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

const compassWord = (deg: number) => ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"][Math.round(((deg % 360) + 360) % 360 / 45) % 8];

/** Base mode (#214): the page shows what base knows, not the true boat, until the end. */
const hidden = () => page.status?.show_true_position === false && !page.card;

function kmTo(a: [number, number], b: [number, number]): number {
  const r = Math.PI / 180;
  const h = Math.sin(((b[0] - a[0]) * r) / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(((b[1] - a[1]) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// ---------- sails and engine (sailboats only, #242) ----------
const PLAN_WORDS: Record<string, [string, string]> = {
  full: ["Full", "All sail up: fastest in light and moderate wind"],
  reef1: ["Reef 1", "Mainsail made a little smaller (reefed) for a fresh breeze"],
  reef2: ["Reef 2", "Mainsail made smaller again for strong wind"],
  storm: ["Storm", "Only small storm sails: for a gale"],
  main_only: ["Main only", "Mainsail up, front sail (jib) rolled away"],
  down: ["Down", "No sails up (bare poles): the boat drifts, or motors"],
};
const ENGINE_WORDS: [string, boolean | null, string][] = [
  ["Auto", null, "The boat decides: it motors only in a calm"],
  ["On", true, "Motor at the power below, whatever the wind"],
  ["Off", false, "Keep the engine off and save the diesel"],
];
let sailPlansShown = "";
/** The Sails and Engine buttons: built once for the boat's own plans, then kept in step with the orders. */
function showSailOrders(): void {
  const sailing = page.status?.sailing;
  $("sailrow").hidden = !sailing;
  document.body.classList.toggle("sailboat", !!sailing);
  if (sailing) document.body.classList.remove("calm"); // the yachts keep every instrument for now (helm/calm.ts)
  if (!sailing) return;
  const key = `${sailing.plans.join()}|${sailing.has_engine}`;
  if (key !== sailPlansShown) {
    sailPlansShown = key;
    const mk = (label: string, title: string, on: () => void) => {
      const b = document.createElement("button");
      b.textContent = label;
      b.title = title;
      b.addEventListener("click", on);
      return b;
    };
    $("sailbtns").replaceChildren(
      mk("Auto", "The boat decides: it makes the sails smaller as the wind rises", () => void setSails(null, engineOrder)),
      ...sailing.plans.map((p) => {
        const [label, title] = PLAN_WORDS[p] ?? [p, p];
        const b = mk(label, title, () => void setSails(p, engineOrder));
        b.dataset.plan = p;
        return b;
      }),
    );
    $("enginebtns").replaceChildren(
      ...ENGINE_WORDS.map(([label, v, title]) => {
        const b = mk(label, title, () => void setSails(sailOrder, v));
        b.dataset.engine = String(v);
        return b;
      }),
    );
  }
  $("enginerow").hidden = !sailing.has_engine;
  for (const b of Array.from($("sailbtns").children) as HTMLElement[]) b.setAttribute("aria-pressed", String((b.dataset.plan ?? null) === sailOrder));
  for (const b of Array.from($("enginebtns").children) as HTMLElement[]) b.setAttribute("aria-pressed", String(b.dataset.engine === String(engineOrder)));
}
async function setSails(sails: string | null, engine: boolean | null): Promise<void> {
  if (busy) return;
  sailOrder = sails;
  engineOrder = engine;
  // The autopilot sets its own sails; choosing them takes over, on its route.
  await setOrder(order === "auto" ? "route" : order, power);
}
/** One plain line on what the sails and engine are doing now. */
function sailText(s: Status): string {
  const g = s.sailing!;
  const plan = g.plan ? (PLAN_WORDS[g.plan]?.[0] ?? g.plan).toLowerCase() : "?";
  const bits = [`Sails ${g.plan === "down" ? "down" : plan}${s.order.sails ? "" : " (auto)"}`];
  if (g.heel_deg != null) bits.push(`leaning ${Math.abs(g.heel_deg).toFixed(0)}°`);
  if (g.has_engine) bits.push(`engine ${g.engine_on ? "on" : "off"}${g.fuel_l != null ? `, ${g.fuel_l.toFixed(0)} L diesel` : ""}`);
  // A sailboat can't sail straight into the wind, or well dead downwind: it zigzags.
  if (g.tactic === "beat") bits.push("zigzagging upwind");
  else if (g.tactic === "run") bits.push("zigzagging downwind");
  // A watch you trimmed at the wheel (phase 2): how it compares with the autopilot, and how long it lasts.
  if (s.trim) {
    const left = (utc(s.trim.until) - utc(s.boat.t)) / 3600e3;
    if (left > 0) bits.push(`your trim ${Math.round(s.trim.share * 100)}% (autopilot ${Math.round(s.trim.factor * 100)}%) for ${left.toFixed(1)} h more`);
  }
  return bits.join(" · ");
}

/** The trim chip under the time bar (Leo): "Your trim: +1.8 km" counting up through a wheel
 * watch, held for a few seconds after it ends. Distance, not percent: it means more. */
let chipGain: number | null = null;
let chipBase: number | null = null;
let chipHold: ReturnType<typeof setTimeout> | undefined;
function showTrimChip(s: Status): void {
  const c = $("trimchip");
  const g = s.trim?.gain_km;
  if (s.trim && g != null) {
    clearTimeout(chipHold);
    chipHold = undefined;
    chipGain = g;
    chipBase = (s.trim_gain_km ?? g) - g; // all watches before this one
    c.hidden = false;
  } else if (chipGain != null && !chipHold) {
    // The watch ended between two looks (at 6 h/s it lasts under a second): its final
    // gain is what the running total grew by since it began.
    if (s.trim_gain_km != null && chipBase != null) chipGain = s.trim_gain_km - chipBase;
    chipHold = setTimeout(() => {
      c.hidden = true;
      chipGain = null;
      chipHold = undefined;
    }, 5000);
  }
  if (chipGain == null) return;
  const km = Math.abs(chipGain) < 10 ? Math.abs(chipGain).toFixed(1) : String(Math.round(Math.abs(chipGain)));
  c.textContent = `Your trim: ${chipGain < 0 ? "−" : "+"}${km} km${s.trim ? "" : " (watch over)"}`;
  c.classList.toggle("lost", chipGain < 0);
}

/** Where the panel's local time is reckoned (the boat, or base's estimate of it). */
let whenHere: [number, number] | null = null;
let whenDrawn = "";
/** The panel's day, date and local time, and the 3D day label, all at the hour the picture
 *  is drawing, every frame: running, paused by you, or paused by a stop (audit A2, #372).
 *  The rest of the panel waits for the picture as before (`shown`), so nothing tells you
 *  the future; these three just never lag or lead it. */
function drawWhen(force = false): void {
  const st = page.status;
  const r = rep();
  if (!st || !page.ready) return;
  const h = r ? Math.min(hour, lastHour(r)) : st.day * 24;
  // From the voyage's own start: in a race the status's clock and its day can belong to different boats once one is out.
  const ms = (r ? utc(r.start) : utc(st.boat.t) - st.day * 86400e3) + Math.round(h * 60) * 60e3; // to the minute
  const key = `${ms} ${whenHere}`;
  if (!force && key === whenDrawn) return;
  whenDrawn = key;
  const day = `Day ${(h / 24).toFixed(1)}`;
  $("clock").textContent = day;
  if (!whenHere) return;
  $("day").textContent = day;
  showCalmDay(day);
  $("when").textContent = new Date(ms).toUTCString().slice(5, 22) + " UTC";
  $("local").textContent = localTime(ms, whenHere[0], whenHere[1]);
  // The strip's date beside the day: the boat's local time and its zone, short; UTC on hover.
  $("c-date").textContent = `${shortLocal(ms, whenHere[0], whenHere[1])} ${zoneLabel(whenHere[0], whenHere[1], ms)}`; // the zone too: locked item S1
  $("c-date").title = $("when").textContent ?? "";
  drawGoal(ms);
}

/** The challenge being sailed, when it has a goal. */
function mission(): (Challenge & { goal: NonNullable<Challenge["goal"]> }) | null {
  const c = challenges.find((x) => x.id === page.challenge);
  return c?.goal ? (c as Challenge & { goal: NonNullable<Challenge["goal"]> }) : null;
}
/**
 * The goal in the strip's time cell (Jonas): "Day 4 of 9" in place of the day, and "storm centre
 * 380 km" in place of the date, with the colour on the km figure only. The cell has room for
 * one line beside the time buttons, so the goal takes that line rather than adding one.
 */
function drawGoal(ms: number): void {
  const m = mission();
  const chip = $("goalchip");
  if (!m || !whenHere) {
    chip.hidden = true;
    $("c-date").hidden = false;
    return;
  }
  const g = goalChip(m.goal, m.start, ms, whenHere[0], whenHere[1]);
  $("day").textContent = g.day;
  chip.hidden = !g.storm;
  $("c-date").hidden = !!g.storm;
  const km = chip.querySelector<HTMLElement>(".g-km")!;
  km.textContent = g.km;
  km.dataset.state = g.state;
}

/** The battery level last told: a fall of 30 points from it is told again, without pausing. */
let socTold: number | null = null;
function batteryNote(s: Status): void {
  if (hidden() || s.over) return;
  const soc = s.boat.soc;
  if (socTold === null || soc > socTold) socTold = soc; // a sunny day raises the bar
  else if (soc <= socTold - 0.3 && soc > 0.2) {
    socTold = soc;
    note(`The battery is down to ${Math.round(soc * 100)}%.`, `Day ${s.day.toFixed(1)}`, TONE_COLOUR.info);
  }
}

function showStatus(): void {
  const s = shown ?? page.status;
  if (!s) return;
  batteryNote(s);
  // The link goes when the picture gets there (a shared game opens with it already gone: no toast).
  // Its toast comes with the failure itself (newEvents): one toast, not two (Leo, Elena).
  if (s.no_link && !linkCut) lockOrders(s.no_link, false);
  showTrimChip(page.status ?? s);
  showReadings(s);
  showSailOrders();
  showOrder();
}

/** The panel's and the dial's readings, at the moment the picture shows (helm/readings.ts): drawn with each status, and again as the picture plays on. */
let readAt = -1;
/** The wave height the strip shows: the sea as drawn at the picture's hour (the sea-state files' wind sea and swells together, where they reach). */
let seaHs: number | null = null;
function showReadings(raw: Status): void {
  readAt = hour;
  // In base mode the page shows what base knows, not the picture's truth.
  const s = hidden() ? raw : statusAtPicture(raw, game.boat, game.ghost, hour);
  const b = s.boat;
  const finish = (game.boat?.course.target ?? [39.5, -13.5]) as [number, number];
  const est = hidden() ? s.base?.estimate : undefined;
  const last = s.base?.last_report;
  // Where the page believes the boat is: the truth, or base's estimate.
  const here: [number, number] = est ? [est.lat, est.lon] : [b.lat, b.lon];
  const fb = bearing(here, finish);
  whenHere = here;
  drawWhen(true);
  let toGo = b.km_to_finish;
  let lead = s.lead_km;
  if (est) {
    const radius = (game.boat?.course.target_radius_m ?? 25000) / 1000;
    toGo = Math.max(kmTo(here, finish) - radius, 0);
    lead = s.ghost.km_to_finish - toGo;
  }
  $("tofinish").textContent = est
    ? `About ${Math.round(toGo).toLocaleString()} km to go (base's guess, ${Math.round(est.age_h)} h old)`
    : `${Math.round(toGo).toLocaleString()} km to the finish`;
  const about = est ? "About " : "";
  const other = page.race?.names[1];
  $("lead").textContent = WATCH ? "" : other ? raceLine(lead, page.race!.names) : Math.abs(lead) < 1 ? "Level with the autopilot ghost" : lead > 0 ? `${about}${Math.round(lead)} km ahead of the ghost` : `${about}${Math.round(-lead)} km behind the ghost`;
  $("lead").className = other ? "" : lead >= 0 ? "good" : "bad"; // a race takes no side
  const socNow = est ? last?.soc ?? null : b.soc;
  const soc = socNow == null ? 0 : Math.round(socNow * 100);
  $("battext").textContent = socNow == null ? "Battery: no report yet" : est ? `Battery ${soc}% at last report` : `Battery ${soc}%`;
  $("batbar").style.width = `${soc}%`;
  $("batbar").style.background = soc < 15 ? "var(--bad)" : soc < 35 ? "var(--warn)" : "var(--good)";
  $("speed").textContent = est ? " · speed unknown" : ` · ${(b.stw * KN).toFixed(1)} kn through the water`;
  // One wave height on the screen: the strip's, when it has one.
  const w = s.weather && !hidden() && seaHs != null ? { ...s.weather, hs: seaHs } : s.weather;
  let windTo: number | null = null;
  let kn = 0;
  if (w) {
    kn = Math.hypot(w.wind_u, w.wind_v) * KN;
    windTo = (Math.atan2(w.wind_u, w.wind_v) * 180) / Math.PI;
    const from = compassWord(windTo + 180);
    const cur = Math.hypot(w.current_u, w.current_v) * KN;
    // No current to speak of has no direction: leave it out rather than say "0.0 kn southward".
    $("weather").textContent = `Wind ${kn.toFixed(0)} kn from the ${from} · waves ${w.hs.toFixed(1)} m${cur < 0.05 ? "" : ` · current ${cur.toFixed(1)} kn ${compassWord((Math.atan2(w.current_u, w.current_v) * 180) / Math.PI)}ward`}`;
  }
  compass.set({ heading: est ? last?.hdg ?? b.heading : b.heading, finish: fb, windTo, windKn: kn });
  // The race with the ghost; in base mode, also what base knows (the picture's numbers would be the truth).
  showStrip(
    est
      ? { lead, guess: true, heading: last?.hdg ?? null, speedKn: null, ...(s.sailing ? { heel: null } : { battery: socNow == null ? null : soc }) }
      : {
          lead,
          guess: false,
          heading: Number.isFinite(b.heading) ? b.heading : null,
          speedKn: b.stw * KN,
          ...(s.sailing ? { heel: s.sailing.heel_deg ?? null } : { battery: socNow == null ? null : soc }),
          ...(w ? { windKn: kn, windTo, waves: w.hs } : {}),
        },
  );
  $("m-togo").textContent = `${est ? "about " : ""}${Math.round(toGo).toLocaleString()} km to go`;
  showMiles(toGo, here, !!est);
  // The simple view (helm/calm.ts): the same numbers in plain words, on one line across the ocean.
  showCalm({ toGo, total: milesStartKm, lead: game.ghost && !WATCH ? lead : undefined, guess: !!est, battery: s.sailing ? undefined : socNow == null ? null : soc, waves: w ? w.hs : undefined });
  $("c-wind").title = `${$("weather").textContent}. Click for the 5-day forecast (F)`;
  if (s.mode === "base" && s.base) {
    const last = dayOf(s.base.last_report.t);
    const w = s.base.waiting;
    $("baseline").textContent = `Base last heard from the boat on day ${last.toFixed(1)}.${w.length ? ` Order on its way: it reaches the boat on day ${dayOf(w[0].due).toFixed(1)}.` : ""}`;
  } else $("baseline").textContent = "";
  $("sailline").hidden = !s.sailing;
  if (s.sailing) $("sailline").textContent = sailText(s);
  $("ghostline").textContent = WATCH ? "" : `${other ? bareRacer(other) : "Ghost"}: battery ${Math.round(s.ghost.soc * 100)}%, ${Math.round(s.ghost.km_to_finish).toLocaleString()} km to go${s.ghost.outcome !== "at_sea" ? `, ${OUTCOME[s.ghost.outcome] ?? s.ghost.outcome}` : ""}`;
}

// ---------- milestones (#331) ----------
/** The crossing's milestones and which are behind her (helm/milestones.ts); null until the first reading, or with no strip. */
let miles: MilestoneWatch | null = null;
let milesStartKm = 0;
let milesTried = false;
let milesShown = "";
/**
 * The strip under the chart's heading, and the moment when she passes a place: a bell and a note.
 * An ocean crossing only: a race has two boats to follow, practice has no ocean, and a challenge
 * with its own goal isn't about the far shore.
 */
function showMiles(toGo: number, here: [number, number], guess: boolean): void {
  if (!milesTried) {
    const rep = game.boat;
    if (!rep || !rep.lat.length) return;
    milesTried = true;
    if (RACE || PRACTICE || mission()) return;
    const target = rep.course.target as [number, number];
    const radius = (rep.course.target_radius_m ?? 25000) / 1000;
    const from: [number, number] = [rep.lat[0] as number, rep.lon[0] as number];
    milesStartKm = Math.max(kmTo(from, target) - radius, 0);
    const list = crossingMilestones(from, target, radius);
    if (!list.length) return;
    miles = new MilestoneWatch(list);
    const bar = $("mile-bar");
    for (const m of list.slice(0, -1)) {
      const tick = document.createElement("i");
      tick.className = "tick";
      tick.dataset.id = m.id;
      tick.title = m.name;
      tick.style.left = `${(fraction(milesStartKm, m.kmToGo) * 100).toFixed(1)}%`;
      bar.append(tick);
    }
    bar.setAttribute("aria-label", `Milestones on the way: ${list.map((m) => m.name).join(", ")}`);
    $("mile").hidden = false;
  }
  if (!miles) return;
  const passed = miles.see(toGo);
  let rang = false;
  for (const m of passed) {
    const n = milestoneNote(m, here, milesStartKm, guess);
    if (!n) continue;
    note(n.text, `Day ${(hour / 24).toFixed(1)}`, TONE_COLOUR.good, n.hl);
    // One strike however many she passed in a long hop: not a peal.
    if (!rang) sound.bell(1);
    rang = true;
  }
  const next = nextWords(miles.milestones, toGo, guess);
  const key = `${(fraction(milesStartKm, toGo) * 100).toFixed(1)}|${next}`;
  if (key === milesShown && !passed.length) return;
  milesShown = key;
  $("mile-fill").style.width = `${key.slice(0, key.indexOf("|"))}%`;
  $("mile-next").textContent = next;
  const watch = miles;
  $("mile-bar").querySelectorAll<HTMLElement>(".tick").forEach((tick) => {
    const m = watch.milestones.find((x) => x.id === tick.dataset.id);
    tick.classList.toggle("done", !!m && watch.passed(m));
  });
}

// ---------- notes ----------
/** The simple view is up (helm/calm.ts), not the full instruments. */
function simpleView(): boolean {
  return document.body.classList.contains("calm") && !document.body.classList.contains("details");
}

/** A toast at the top (Leo's plan, item 6): gone on its own, longer for a warning; the reason
 * the clock stopped stays until it runs again. All of them go into the big map's log. */
function note(text: string, when: string, colour: string, hl?: string): void {
  const simple = simpleView();
  // The player can carry on before the picture has reached the stop: then nothing is paused when its note comes.
  if (rate > 0) text = text.replace(/^Paused: /, "");
  hud.toast(ordersButton(text, simple), when, colour, { quiet: simple && quietNote(text, when), warn: colour === TONE_COLOUR.warn || colour === TONE_COLOUR.bad, sticky: /^Paused:/.test(text), hl });
}

/** A knockdown in the first hours, told as "just after the drop" (Elena, 14 Nov; helm/roughStart.ts). */
function knockedAtStart(e: ReplayEvent, who: "boat" | "ghost"): string | null {
  const m = e.kind === "capsize" && e.h <= START_H ? /(\d+) knockdown\(s\), Hs ([\d.]+) m/.exec(e.detail) : null;
  if (!m) return null;
  const lost = !!rep(who)?.events.some((x) => x.kind === "lost" && Math.abs(x.h - e.h) < 1e-6);
  return knockdownNote(e.h, Number(m[1]), m[2], lost);
}

function newEvents(): void {
  // Only what the picture has got to: the simulator runs ahead of it.
  const seen = (who: "boat" | "ghost") => rep(who)?.events.filter((e) => isNotable(e) && e.h <= hour + 1e-6) ?? [];
  const evs = { boat: seen("boat"), ghost: seen("ghost") };
  // The same thing to both boats at the same hour (both knocked flat by one wave) is one
  // note, "You and the ghost", not two (audit 13, #334).
  const same = (a: ReplayEvent, b: ReplayEvent) => Math.abs(a.h - b.h) < 1 && describeEvent(a, "") === describeEvent(b, "");
  for (const who of ["boat", "ghost"] as const) {
    const other = who === "boat" ? evs.ghost : evs.boat;
    for (const e of evs[who].slice(shownEvents[who])) {
      const both = other.some((o) => same(e, o));
      if (both && who === "ghost") continue; // told with your boat's note
      const label = both ? "You and the ghost" : who === "boat" ? "You" : "Ghost";
      // A watched voyage has one boat and nobody at the helm: the note names the boat, as Watch a voyage does.
      // A race names each boat (the same thing to both is still one note, told with boat A's).
      if (SPECTATE) {
        const name = rep(who)?.boat ?? "";
        // Never the same note twice (the log can name one thing two ways), and in a race one note at a time (Elena):
        // the new one takes the old one's place, and fades after a few seconds like any other.
        const told = `${who} ${describeEvent(e, name)}`;
        if (lastNote[told] !== undefined && e.h - lastNote[told] < 6) continue;
        lastNote[told] = e.h;
        if (RACE) for (const old of Array.from($("notes").querySelectorAll<HTMLElement>(".note:not(.out)"))) hud.dropToast(old);
        note(describeEvent(e, name), `${RACE ? `${both ? "Both boats" : name} · ` : ""}Day ${(e.h / 24).toFixed(1)}`, TONE_COLOUR[toneOf(e)]);
        if (who === "boat" && hour - e.h < 3) moment(e);
        continue;
      }
      const cut = who === "boat" ? linkCutBy(e) : null;
      if (cut && pausedFor.has(e.h)) continue; // the pause's own note tells it
      const text = cut ? NO_LINK_WORDS[cut] : knockedAtStart(e, who) ?? describeEvent(e, who === "boat" ? "your boat" : "the ghost");
      // The log can name one failure twice (the part, then what it means): one note is enough.
      const key = `${who} ${text}`;
      // The log names one failure twice within hours: nothing more for it. A daily repeat only loses its note, not its moment.
      if (lastNote[key] !== undefined && e.h - lastNote[key] < 6) continue;
      if (lastNote[key] !== undefined && e.h - lastNote[key] < repeatGapH(noteCount[key] ?? 0)) {
        if (who === "boat" && hour - e.h < 3) moment(e);
        continue;
      }
      lastNote[key] = e.h;
      noteCount[key] = (noteCount[key] ?? 0) + 1;
      if (!(who === "boat" && toldAtPause.has(eventKey(e)))) (cut ? noteAlone : note)(text, `${label} · Day ${(e.h / 24).toFixed(1)}`, TONE_COLOUR[toneOf(e)]);
      if (who === "boat") somethingHappened();
      if (who === "boat" && hour - e.h < 3) moment(e);
    }
  }
  shownEvents.boat = evs.boat.length;
  shownEvents.ghost = evs.ghost.length;
}
const lastNote: Record<string, number> = {};
const noteCount: Record<string, number> = {};

// ---------- "Sound on?" (#334) ----------
// No autoplay, ever; but sound sells the sea, and it's easy to miss the button. So once you
// set sail, ask once. "No thanks" is remembered (the sound module stores it as muted), and the
// question goes away by itself after 20 seconds.
/** The sound ask waits: one thing to read at a time at the start (Leo). It comes a minute in, or after the first call, whichever is first. */
let soundAskTimer = 0;
function askSoundLater(): void {
  if (sound.on || sound.muted || sound.remembered) return;
  clearTimeout(soundAskTimer);
  soundAskTimer = window.setTimeout(askSound, 60_000);
}
let soundAsked = false;
function askSound(): void {
  clearTimeout(soundAskTimer);
  if (soundAsked || page.card || sound.on || sound.muted || sound.remembered) return; // turned on last visit: it comes back at the first click
  soundAsked = true;
  const box = $("soundask");
  box.hidden = false;
  document.body.classList.add("asking-sound");
  const close = () => {
    box.hidden = true;
    document.body.classList.remove("asking-sound");
  };
  $("soundyes").onclick = () => {
    sound.enable();
    close();
  };
  $("soundno").onclick = () => {
    sound.disable(true);
    close();
  };
  setTimeout(close, 20_000);
}

// ---------- moments (#329) ----------
// What happens to the boat shows in the picture, not only in a note: time slows to an
// hour a second for a few seconds, a knockdown throws the boat over with a crash of
// water and a shake, a breakdown flashes a warning (the broken part already shows on
// the model), and the finish sounds a horn. The results card waits for the picture.
let kick = { t: -99, dir: 1 };
let slowUntil = 0;
/** A call coming up: slow down from `from`, turn the camera to `look` (compass), until `h` (voyage hours). */
let foresee: { from: number; h: number; look: number | null } | null = null;
let finishing = false;
const shake = new THREE.Vector3();
const stillCamera = matchMedia("(prefers-reduced-motion: reduce)").matches;

function moment(e: ReplayEvent, side?: number): void {
  const now = clock.getElapsedTime();
  if (e.kind === "capsize") {
    kick = { t: now, dir: side ?? (Math.random() < 0.5 ? -1 : 1) };
    const k = ride?.knock(now, kick.dir); // thrown flat, hangs, rights itself (boats/ride.ts)
    if (k) cutToKnockdown(k, now);
    pourAt = k ? k.rising : now; // the water she scooped runs off as she comes back up
    contact?.slam(1); // under a breaking crest
    sound.crash();
    flash("spray");
    slowUntil = now + 4;
  } else if (["part_failed", "ship_strike", "one_motor", "motors_off", "battery_empty"].includes(e.kind)) {
    sound.breakdown(e.kind); // the part stopping, then the instrument's chirp
    flash("alarm");
    slowUntil = now + 3;
    if (e.kind !== "ship_strike" && (e.kind !== "part_failed" || /^thruster_/.test(failedPart(e).part))) cutToMotor();
  } else if (e.kind === "arrived") {
    // Not on "finish_line": the race's long line can be crossed 1,500 km from the target, and a horn says "finished".
    sound.horn();
    slowUntil = now + 4;
  }
}

/**
 * A knockdown is seen, not read (M5): the camera goes to her beam, on the side she is thrown
 * towards, and holds there locked off while she goes over and comes back up, then returns to
 * where it was. Not in the film (it has its own Knockdown sequence), not at the wheel (your
 * hands are on the boat), not with reduced motion; a drag on the view takes the camera back.
 */
/** The middle of the open picture beside the orders panel, across the screen (-1 .. 1): the screen's middle when the panel is closed. */
function openMiddle(): number {
  const r = document.getElementById("orders")?.getBoundingClientRect();
  // The panel on the left, open, and not the whole width (a phone's sheet): the space runs from its right edge to the screen's.
  if (!r || r.width < 1 || r.height < 1 || r.left > innerWidth * 0.25 || r.right > innerWidth * 0.6) return 0;
  return Math.max(0, r.right) / innerWidth;
}
let knockCut: Focus | null = null;
const lampAt = new THREE.Vector3();
const propAt: THREE.Vector3[] = [];
function cutToKnockdown(k: KnockdownTiming, now: number): void {
  if (knockCut || cine.on || wheelNow || stillCamera || arrival || page.card || !page.ready) return;
  const shot = slideTo(knockdownShot(filmHost, k.side), camera.aspect, openMiddle());
  const off = shot.pos.sub(controls.target);
  knockCut = focusBoat(camera, () => controls.target, {
    easeMs: KNOCK_EASE_MS,
    holdMs: Math.max(1500, (k.upright - now + 1) * 1000 - KNOCK_EASE_MS),
    framing: (t) => ({ pos: t.clone().add(off), quat: shot.quat, fov: shot.fov }),
  });
}
/**
 * A dead motor visibly stops (M5): the camera goes to above her quarter, astern, where each
 * running motor leaves its churned trail on the water, and holds while the dead one's dies
 * away. Only a boat with motors; gated as the knockdown's cut is.
 */
function cutToMotor(): void {
  if (!propWash || knockCut || cine.on || wheelNow || stillCamera || arrival || page.card || !page.ready) return;
  const shot = slideTo(motorShot(filmHost), camera.aspect, openMiddle());
  const off = shot.pos.sub(controls.target);
  knockCut = focusBoat(camera, () => controls.target, { easeMs: 600, holdMs: 3200, framing: (t) => ({ pos: t.clone().add(off), quat: shot.quat, fov: shot.fov }) });
}
const KNOCK_EASE_MS = 400; // there by the time she is flat (ride.ts: 0.5 s and up)

function flash(kind: "spray" | "alarm"): void {
  const el = $("flash");
  el.className = "";
  void el.offsetWidth; // restart the animation
  el.className = kind;
}

/** Play at an hour a second: during a moment, and over the last hours before the end. */
function slowNow(t: number): boolean {
  return t < slowUntil || (finishing && shownTo - hour < 3) || inStretch(foresee, hour);
}

// ---------- running time ----------
async function sail(kind: "6h" | "day" | "event" | "end"): Promise<void> {
  if (busy || !page.ready || page.status?.over) return;
  setRate(0); // a skip pauses the clock: you see where it got to
  ++decisionSeq; // a look under way is for a moment that is gone
  setCallComing(false);
  setLooking(false);
  setBusy(true, "Sailing...");
  if (inFlight) await inFlight; // the clock's own run finishes first
  if (page.status?.over) return setBusy(false);
  // A jump during the last jump's replay: that replay is skipped to its end (you asked to
  // move on), so only the clock's own lead counts below (CI #391: back-to-back hops shrank).
  if (hopPlay) {
    hour = shownTo;
    hopPlay = false;
  }
  const from = hour;
  // The simulator can be some hours ahead of the picture: "until something happens" stops at
  // most 3 days on from what you see (CI #391: day 0.375 to 4.125 with the battery stop gone).
  const ahead = Math.max(0, lastHour(game.boat!) - from);
  try {
    const opts =
      kind === "6h"
        ? { hours: 6, breakdown: false }
        : kind === "day"
          ? { hours: 24, breakdown: false }
          : kind === "end"
            ? { hours: 24 * 200, breakdown: false } // the game ends by itself (finish, landfall or max days)
            : { ...untilOptions(), hours: Math.max(1, UNTIL_H - ahead) };
    // Eased off for a night (helm/powerCall.ts): a skip that runs past the night sails to the
    // night's end first and puts the power back, so "Sail to the end" is not sailed at 10%.
    let stopped: Stop | null = null;
    let left = opts.hours;
    const nightLeft = nightEase && game.status ? Math.ceil(nightEase.dark + NIGHT_OVER_H - game.status.day * 24) : 0;
    if (nightLeft > 0 && nightLeft < left) {
      stopped = await game.run({ ...opts, hours: nightLeft });
      left -= nightLeft;
      await morning();
      if (stopped !== "time" || game.status?.over) left = 0;
    }
    if (left > 0) stopped = await game.run({ ...opts, hours: left });
    if (stopped === null) return setBusy(false);
    await morning();
    page.status = game.status;
    snagLook();
    page.stops.push(stopped);
    shownTo = Math.max(lastHour(game.boat!), from);
    hour = from; // animate from where we were
    hopPlay = true;
    present();
    chartDirty = true;
    if (stopped === "breakdown") {
      // The note for it is already up (newEvents): say so plainly instead of twice.
      const e = game.boat!.events.filter(isNotable).at(-1);
      // A lost link is told once, by its own toast (newEvents), not again here (Leo, Elena).
      const cut = e ? linkCutBy(e) : null;
      if (cut && e) pausedFor.add(e.h); // told here, with the pause; newEvents leaves it
      (cut ? noteAlone : note)(cut ? NO_LINK_WORDS[cut] : e ? `Stopped: ${describeEvent(e, "your boat")}` : stopText(stopped, page.status), cut && e ? linkLabel(e) : `Day ${page.status!.day.toFixed(1)}`, cut ? TONE_COLOUR.bad : TONE_COLOUR.warn);
    } else if (callDue()) {
      // Stopped for the challenge's big call: the card says why, not "three quiet days".
    } else if (!(kind !== "event" && stopped === "time"))
      note(stopText(stopped, page.status), `Day ${page.status!.day.toFixed(1)}`, stopped === "ghost_passed" || stopped === "silence" ? TONE_COLOUR.warn : stopped === "passed_ghost" ? TONE_COLOUR.good : TONE_COLOUR.info);
    await refreshForecast();
    if (page.status?.over) finishing = true; // the results wait for the picture (#329)
    // A challenge's big call (and the toast after it) come on a skip too: "Until something
    // happens" stops on the call's day, and the call is the something.
    else if (mission()) maybeDecide(true);
  } catch (e) {
    fail(e);
    return;
  }
  setBusy(false);
}

// ---------- the clock (John, 11 Nov) ----------
// Once you set sail, time runs by itself at a speed picked on the time bar, like a
// flight sim's time compression, and pauses when something happens (the stops of
// "until something happens"). The simulator runs a little ahead of the picture in
// short runs, so a new order takes effect within about a second of play.
/** Real time: a second of the voyage every second, in voyage hours per second. */
const REAL_TIME = 1 / 3600;
/** Voyage hours per second to start at: what a hop used to play at. (T4, the helm's starting speed, is John's call.) */
const DEFAULT_RATE = 6;
let rate = 0;
let lastRate = DEFAULT_RATE;
/**
 * A new voyage's first hours play at an hour a second, then the clock steps up to
 * DEFAULT_RATE by itself (Elena, 12 Nov): at six hours a second, the morning of the drop
 * was gone in two seconds and a new player's first look was a night sea. The voyage hour
 * to step up at, or null once the player picks a speed or pauses.
 */
let easeUpAt: number | null = null;
const FIRST_HOURS = 6;
/** The rate a speed button stands for ("rt" is real time). */
const rateOf = (b: HTMLElement): number => (b.dataset.rate === "rt" ? REAL_TIME : Number(b.dataset.rate));
/** The stop conditions armed when the clock started (so "a big battery drop" is measured from then). */
let armed: Record<string, number | boolean> | null = null;
let inFlight: Promise<void> | null = null;
/** The clock is paused and no simulator run is on its way. */
const clockIdle = (): boolean => !rate && !inFlight;
let forecastAt = -Infinity;
/** The simulator runs ahead of the picture (the clock's runs, and a skip while it plays
 *  out). The panels show each status once the picture gets to its hour, so they never
 *  tell you the future, and the 3D day label and the panel agree (#322). page.status
 *  is always the simulator's latest; `shown` is what the panels show. */
const pending: { at: number; st: Status }[] = [];
let shown: Status | null = null;

/** Show the simulator's latest status once the picture has got to it. */
function present(st: Status | null = page.status): void {
  if (!st) return;
  const at = Math.min(st.day * 24, Math.max(shownTo, hour)); // the track's last row can fall short of the status hour
  while (pending.length && pending[pending.length - 1].at >= at - 1e-6) pending.pop(); // superseded
  if (hour >= at - 1e-6) {
    pending.length = 0;
    shown = st;
    showStatus();
  } else pending.push({ at, st });
}
/** After a stop pauses the clock, the picture still plays on to the moment it happened, at this speed. A pause you press freezes it at once. */
let drainRate = 0;
/** A skip's hours playing out (the old hop playback). */
let hopPlay = false;

function applyPending(all = false): void {
  let changed = false;
  while (pending.length && (all || hour >= pending[0].at - 1e-6)) {
    shown = pending.shift()!.st;
    changed = true;
  }
  if (changed) showStatus();
}

/** Eased off for the night (the night call): the order and power to go back to in the morning. */
let nightEase: { order: Heading; power: number; dark: number } | null = null;
/** Morning after "ease off till sunrise": the power goes back to what it was, with a note (helm/powerCall.ts). */
async function morning(): Promise<void> {
  const st = game.status;
  if (!nightEase || !st || st.over || mode !== "hands_on") return;
  const h = st.day * 24;
  const back = morningPower(nightEase, order, power, st.weather?.ghi ?? 0, h);
  if (back === null && h > nightEase.dark && ((st.weather?.ghi ?? 0) >= SUNRISE_GHI || h >= nightEase.dark + NIGHT_OVER_H)) nightEase = null; // you changed it: yours stands
  if (back === null) return;
  nightEase = null;
  const plan = morningPlan(order, back, st.boat.soc, powerBeforePush !== null);
  if (plan.order !== "auto") $<HTMLInputElement>("power").value = String(Math.round(plan.power * 100));
  const sent = plan.order === "auto" ? setOrder("auto") : setOrder(plan.order, plan.power);
  const text = plan.text;
  whenAt(st.day * 24, () => note(text, `Day ${st.day.toFixed(1)}`, TONE_COLOUR.info));
  await sent;
}

/** The speed the clock last ran at (a race's "Follow her to the end" carries on at it). */
let rateAtEnd = 0;
/** A call is decided and its card is waiting for the picture to reach its moment. Until the card
 * is up, ▶ or a speed cannot carry on past it (Nina, 14 Nov: at 4 days a second a quick press
 * lost 8 of 11 calls with no word). The press picks the speed to carry on at after the call. */
let callComing = false;
function setCallComing(on: boolean): void {
  callComing = on;
  page.callComing = on;
  showClock();
}
/** A speed the player pressed (▶, a speed button, Space or 1 to 5). With a "Your call" card up it
 * cannot carry on past the card ("Time is paused until you choose"): a quick second press as the
 * card appeared used to hide it with no choice made. The speed is kept for after the call. */
function playerRate(r: number, picked = true): void {
  // A speed of the player's own is never changed for them again this voyage (helm/timebar.ts, quiet stretches).
  if (r > 0 && picked) {
    ratePicked = true;
    quietFast = false;
  }
  if (r > 0 && !$("decide").hidden) {
    lastRate = r;
    return;
  }
  setRate(r);
}
/** Something of hers to read: a quiet stretch's faster time ends, and the quiet is counted afresh. */
function somethingHappened(): void {
  quietFromH = hour;
  if (quietFast && rate === QUIET_RATE) {
    quietFast = false;
    setRate(DEFAULT_RATE);
  }
}
/** A quiet stretch runs at a day a second (helm/timebar.ts): on now; the player has picked a speed;
 * the voyage hour the quiet is counted from; the note has been shown. */
let quietFast = false;
let ratePicked = false;
let quietFromH = 0;
let quietTold = false;
function setRate(r: number, drain = false): void {
  // Anything that stops the clock ends a quiet stretch's faster time: it carries on at the usual speed.
  if (quietFast && r === 0) {
    quietFast = false;
    lastRate = DEFAULT_RATE;
  }
  if (r > 0 && rate === 0) quietFromH = hour; // the quiet is counted from when the clock last started
  if (r > 0 && callComing) {
    lastRate = r;
    if (!drainRate) drainRate = r; // paused by hand before the card: the picture plays on to it
    return;
  }
  // Your voyage is over and the picture is playing out to the results: a speed key (1 to 5, Space) can't start the
  // clock again. It used to, and the run-out stopped where it was with no results card ever coming.
  if (r > 0 && !SPECTATE && page.status?.over) return;
  if (rate > 0) rateAtEnd = rate; // the speed the clock last ran at
  easeUpAt = null;
  drainRate = drain && rate > 0 ? rate : 0;
  if (r > 0) {
    $("decide").hidden = true;
    if (tipUp === "call") hideTip(); // the decision went without a choice (the wheel was taken): its tip goes too
    $("fcbox").classList.remove("lit");
    hud.unstick();
    hud.clockRuns();
    lastRate = r;
    if (!rate) armed = untilOptions();
  } else armed = null;
  rate = r;
  page.clock = r;
  showClock();
}

function showClock(): void {
  const off = !page.ready || done();
  $("timebar").hidden = off;
  $("timestate").hidden = off;
  if (off) $("keyhint").hidden = true;
  $("timebar").classList.toggle("paused", rate === 0);
  const pause = $("t-pause");
  pause.setAttribute("aria-pressed", String(rate === 0));
  pause.textContent = rate === 0 ? "▶" : "❚❚";
  pause.title = rate === 0 ? "Carry on (space bar)" : "Pause (space bar)";
  for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>("#timebar .rate"))) b.setAttribute("aria-pressed", String(rate > 0 && rateOf(b) === rate));
  $("timestate").textContent = rate === 0 && callComing ? "Paused: your call is coming up" : rate === 0 && !$("decide").hidden ? "Paused: make your call" : rate === 0 ? "Paused: press ▶ or a speed to carry on" : rate === REAL_TIME ? "▶ Real time" : rate === 1 ? "▶ 1 hour a second" : rate < 24 ? `▶▶ ${rate} hours a second` : rate === 24 ? "▶▶▶ 1 day a second" : `▶▶▶ ${rate / 24} days a second`;
}

/** Whether she was snagged at the last look (undefined: not looked yet, or an older simulator). */
let wasSnagged: boolean | undefined;
/** After every run of the simulator (the clock's and the skip buttons'): a snag that has worked loose
 *  is told, once the picture gets there. It has no event of its own. A snag that both came and went
 *  inside one skip is not told. */
function snagLook(): void {
  const st = game.status;
  if (!st) return;
  if (!SPECTATE && snagGone(wasSnagged, st.snagged)) {
    const d = `Day ${st.day.toFixed(1)}`;
    whenAt(st.day * 24, () => note(SNAG_GONE, d, TONE_COLOUR.good));
  }
  wasSnagged = st.snagged;
}
/** One short run of the simulator, ahead of the picture. */
async function clockRun(): Promise<void> {
  // Eased off for a night: short runs, so the morning is not stepped over (helm/powerCall.ts).
  // Near the line too, so the last day's sprint card is not stepped over (helm/sprint.ts).
  const st0 = game.status;
  const nearLine = !SPECTATE && mode === "hands_on" && st0 && !st0.over && !mission() && !st0.sailboat && !st0.no_link && st0.power_w > 0 ? sprintRunCap(st0.boat.km_to_finish, asked.sprint.day, st0.boat.soc) : null;
  const hours = Math.min(nightEase ? NIGHT_RUN_H : Infinity, nearLine ?? Infinity, runHours(rate, !SPECTATE), !SPECTATE && mode === "hands_on" && !mission() ? firstCallCap(st0 ? st0.day * 24 : 0, chaseAsked, CHASE_UNTIL_H) : Infinity);
  try {
    const stopped = await game.run({ ...(armed ?? untilOptions()), hours });
    page.stops.push(stopped);
    page.status = game.status;
    shownTo = Math.max(lastHour(game.boat!), shownTo);
    present();
    chartDirty = true;
    void morning();
    snagLook();
    if (stopped === "battery") {
      // Reaching the reserve is news, not a choice: a note, and the clock runs on.
      // The night call ("ease off before dark?") is the battery stop with a choice in it (Leo, F5).
      armed = untilOptions(); // only the reserve stops it now; big drops are batteryNote's
      const d = `Day ${game.status!.day.toFixed(1)}`;
      whenAt(game.status!.day * 24, () => note(stopText(stopped, game.status), d, TONE_COLOUR.info));
    } else if (stopped !== "time" && !(SPECTATE && stopped === "over")) {
      setRate(0, true);
      const d = `Day ${game.status!.day.toFixed(1)}`;
      // The end has its own slow last hours (slowNow); every other stop gets them here.
      if (stopped !== "over") foresee = { ...stopStretch(game.status!.day * 24), look: null };
      if (stopped === "breakdown") {
        const e = game.boat!.events.filter(isNotable).at(-1);
        const cut = e ? linkCutBy(e) : null;
        if (e) toldAtPause.add(eventKey(e));
        if (cut && e) pausedFor.add(e.h); // one toast for a lost link, with the pause (Leo, Elena)
        whenAt(game.status!.day * 24, () => (cut ? noteAlone : note)(`Paused: ${cut ? NO_LINK_WORDS[cut] : e ? knockedAtStart(e, "boat") ?? describeEvent(e, "your boat") : stopText(stopped, game.status)}`, e ? linkLabel(e) : d, cut ? TONE_COLOUR.bad : TONE_COLOUR.warn));
      } else if (stopped !== "over")
        whenAt(game.status!.day * 24, () => note(`Paused: ${stopText(stopped, game.status)}`, d, stopped === "ghost_passed" || stopped === "silence" ? TONE_COLOUR.warn : stopped === "passed_ghost" ? TONE_COLOUR.good : TONE_COLOUR.info));
    }
    // The forecast strip: fresh every half day of play, and at every pause.
    if (game.status!.day * 24 - forecastAt >= 12 || rate === 0) {
      forecastAt = game.status!.day * 24;
      await refreshForecast();
    }
    if (stopped === "time" || stopped === "battery") maybeDecide();
    if (game.status?.over) {
      // The picture plays on to the end, slowing for the last hours; then the results (#329).
      // Watching, nothing stops: the bar and the chosen speed stay until the picture gets there (tickClock).
      if (!SPECTATE) {
        setRate(0, true);
        drainRate = Math.max(drainRate, 6);
      }
      finishing = true;
    }
  } catch (e) {
    setRate(0);
    fail(e);
  }
}

/** A forecast look (route check, chase, a Stream call that may be only a note) is under way:
 * the simulator waits where it is so the answer fits the moment, but the clock is not
 * paused. The picture plays on up to the simulator and the time bar keeps its speed; only a
 * card, if the look ends in one, pauses the clock (CI #391: a look read as "Paused"). */
let looking = false;
/** When the look under way began (clock seconds), and how long looks have been taking (s). */
let lookFrom = 0;
let lookTakes: number | null = null;
function setLooking(on: boolean): void {
  const now = clock.getElapsedTime();
  if (on && !looking) lookFrom = now;
  else if (!on && looking) lookTakes = lookExpect(lookTakes, now - lookFrom);
  looking = on;
}

/** "Until something happens" runs at most this long (the simulator's own cap, 72 h). */
const UNTIL_H = 72;

/** This frame's share of the clock: move the picture on, and keep the simulator ahead of it. */
function tickClock(dt: number): boolean {
  if (!(rate > 0) || busy || !page.ready || done() || cine.on) return false;
  if (page.status?.over) {
    // A watched voyage with all its rows in: play them out at the chosen speed, nothing more to fetch.
    if (inFlight) return false;
    hour = runOutStep(clock.getElapsedTime() < slowUntil ? Math.min(rate, 1) : rate, dt, hour, shownTo);
    return true;
  }
  // Ease off as the simulator's lead runs down, so a slow computer sees slower, smooth time rather than stop-start.
  if (easeUpAt !== null && hour >= easeUpAt) setRate(DEFAULT_RATE);
  // Days with nothing to do go by at a day a second, until something comes up (helm/timebar.ts).
  if (!SPECTATE && !THEIRS && mode === "hands_on" && !looking && !callComing && !(guided && !wasSeen("call")) && quietStepUp(rate, DEFAULT_RATE, ratePicked, hour - quietFromH)) {
    quietFast = true;
    setRate(QUIET_RATE);
    if (!quietTold) {
      quietTold = true;
      note(QUIET_NOTE, `Day ${(hour / 24).toFixed(1)}`, TONE_COLOUR.info);
    }
  }
  const ahead = shownTo - hour;
  const r = clock.getElapsedTime() < slowUntil ? Math.min(rate, 1) : rate; // a moment (#329) plays at an hour a second
  // While a look holds the simulator, make what is in hand last the look (helm/timebar.ts lookPace).
  const pace = looking ? lookPace(r, ahead, (lookTakes ?? 3) - (clock.getElapsedTime() - lookFrom)) : ahead >= r / 2 ? r : r * Math.max(0.2, (2 * ahead) / r);
  hour = Math.min(shownTo, hour + dt * pace);
  if (!inFlight && !looking && shownTo - hour < rate)
    inFlight = clockRun().finally(() => {
      inFlight = null;
    });
  return true;
}

for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>("#timebar .rate"))) b.addEventListener("click", () => playerRate(rateOf(b)));
$("t-pause").addEventListener("click", () => playerRate(rate ? 0 : lastRate, false));
// Keys, so it feels like steering rather than filling in a form (Leo's review): Space
// pauses or carries on, 1-3 pick a speed, Left/Right turn 5 degrees, Up/Down change power.
const SPEED_KEYS: Record<string, number> = { Digit1: REAL_TIME, Digit2: 1, Digit3: 6, Digit4: 24, Digit5: 96, Numpad1: REAL_TIME, Numpad2: 1, Numpad3: 6, Numpad4: 24, Numpad5: 96 };
/** The key hint under the time bar: for the first minute, or until a key is used. */
let keyHintTimer: ReturnType<typeof setTimeout> | undefined;
function hideKeyHint(): void {
  const k = $("keyhint");
  if (k.hidden || k.classList.contains("gone")) return;
  k.classList.add("gone");
  clearTimeout(keyHintTimer);
  keyHintTimer = setTimeout(() => (k.hidden = true), 1000);
}
// Held arrows (Rosa, src/helm/keys.ts): a tap is 5 degrees or 5 %, Shift is 1; holding keeps
// it moving, faster the longer you hold. The dial follows every frame; the simulator is told a
// few times a second and where it stopped, newest order only.
const sendHeading = latestOnly<number>((h) => setOrder(h));
const sendPower = latestOnly<number>((p) => setOrder(order, p));
const axes = {
  heading: new HeldAxis(
    {
      value: () => (typeof order === "number" ? order : headingNow()),
      preview: (h) => {
        order = h;
        showOrder();
      },
      commit: sendHeading,
    },
    HEADING,
  ),
  power: new HeldAxis(
    {
      value: () => power,
      preview: (p) => {
        power = p;
        $<HTMLInputElement>("power").value = String(Math.round(p * 100));
        showOrder();
      },
      commit: sendPower,
    },
    POWER,
  ),
};
function releaseKeys(): void {
  axes.heading.release(performance.now());
  axes.power.release(performance.now());
}
addEventListener("blur", () => {
  releaseKeys();
  wheel.release();
});

/** Resolves after the browser has painted the current DOM, so a long simulator call can't hold it back. */
const nextPaint = () => new Promise<void>((res) => requestAnimationFrame(() => setTimeout(res, 0)));

// "Take the wheel" (Rosa, Gameplay; plan reviewed by Leo): sail the boat yourself in real
// time. The voyage clock waits while you do; for now a spell doesn't move the voyage.
let wheelRate = 0; // the clock's speed before the spell, to carry on at
let wheelNow: WheelFrame | null = null;
/** Where the last wheel frame had the boat (metres from the spell's start). */
let wheelLast: { x: number; y: number } | null = null;
const wheel = new WheelSession({
  ended: (r) => void (prologueDone ? prologueEnded(r) : PRACTICE ? practiceEnded(r) : wheelEnded(r)),
  note: (text) => note(text, "At the wheel", TONE_COLOUR.warn),
});
(window as unknown as { __wheel: WheelSession }).__wheel = wheel;
/** Phase 2 (Sam, Theo, Maya): a spell of a minute or more sets how well the boat is trimmed
 * for the next watch, as an order the simulator sails (clamped there), never by moving the boat here. */
async function wheelEnded(r: WheelResult): Promise<void> {
  wheelNow = null;
  // Esc is answered in the frame it's pressed (Leo): the strip shows the order the boat goes back
  // to now; the camera eases out on its own time. If the simulator still has to take the spell's
  // trim, the cell says so ("Autopilot…") until it lands, and the page paints before it starts.
  showOrder();
  let counts: { hours: number } | null = null;
  const st = page.status;
  if (r.sailedSecs >= COUNTS_AFTER_S && st?.sailboat && st.trim !== undefined && mode === "hands_on") {
    const cell = $("c-orderv");
    cell.textContent = `${cell.textContent}…`;
    await nextPaint();
    try {
      if (inFlight) await inFlight;
      const o = await game.order(order, power, sailOrder, engineOrder, r.share);
      page.status = game.status;
      if (o.trim_until) {
        counts = { hours: Math.round((utc(o.trim_until) - utc(page.status!.boat.t)) / 3600e3) };
        // The chart draws this watch brighter (Leo). A new watch cuts the last one short.
        const from = (utc(page.status!.boat.t) - startMs) / 3600e3;
        const last = trimWatches.at(-1);
        if (last && last[1] > from) last[1] = from;
        trimWatches.push([from, (utc(o.trim_until) - startMs) / 3600e3]);
        chartDirty = true;
      }
      present();
    } catch (e) {
      console.warn("the simulator didn't take the spell's trim", e);
    }
  }
  note(wheelSummary(r, counts), "At the wheel", r.reached ? TONE_COLOUR.good : TONE_COLOUR.info);
  showOrder();
  setRate(wheelRate);
}
// "Practice sailing" (Leo): helm.html?practice. The cruiser, no voyage and no simulator to
// load. Off Annapolis (Leo's plan, Maya approved 12 Nov) it's a course: the triangle or the
// run to Thomas Point Light, in a breeze you pick, timed against your best, and the Bay's
// depths end the run in shallow water. Where this copy of the site has no Bay squares, it's
// the old drills: a spell to a mark in a steady wind, a new one each time.
// Practice never feeds a voyage, the odds or the leaderboard (Maya's condition 1).
const PRACTICE = SS.where === "annapolis" && !SPECTATE; // ?where=annapolis, or the old ?practice

// Crossings saved in the browser (M3): your own crossing is kept as it goes, so closing the
// tab and coming back can offer "Continue your voyage". Not a watched voyage or race, practice, or a
// game someone shared with you (?continue=1 marks your own, coming back).
/** The boat's name on the offer: the Set sail card's (the player's own words for their design);
 * for a voyage that came back, the name it was saved with. */
let keptBoat: string | null = null;
/** The boat's name as the Set sail card showed it when this voyage began. Taken then, not read later: the card's
 *  name follows "my boat", which the player can change from the top bar, or another tab, while she is at sea. */
let sailedName = "";
/** The name of the boat this voyage is sailed in (a continued voyage keeps the name it began with). Empty when it
 *  isn't known: someone else's shared voyage, or a continued one whose save is gone. */
const sailedAs = (): string => keptBoat || sailedName;
/** A slow-down that is only for a while and still on (the storm card's "ride it out", the night
 * card's "ease off"): what to go back to, for the save, so a reload doesn't forget it (#657). */
function slowedFor(): SavedBack | null {
  const storm = spell ? afterBlow(spell.back ?? null, orderSeq) : null;
  if (spell && storm) return { why: "storm", heading: storm.order, power: storm.power, h: spell.h, kind: spell.kind === "gale" ? "gale" : "waves", chose: spell.chose === "hold" ? "hold" : spell.turned ? "dodge" : "slow", km: spell.km };
  if (nightEase && order === nightEase.order && Math.abs(power - EASE_POWER) < 1e-6) return { why: "night", heading: nightEase.order, power: nightEase.power, h: nightEase.dark, kind: null, chose: null, km: null };
  return null;
}
/** Coming back to a voyage left while slowed: take the slow-down up again, so it ends as it would have. */
function takeUpSlowdown(b: SavedBack, kmToFinish: number): void {
  // The night's heading is the one on the helm now (the save's, to a tenth of a degree): morning compares it exactly.
  if (b.why === "night") nightEase = { order, power: b.power, dark: b.h };
  else spell = { kind: b.kind ?? "waves", h: b.h, chose: b.chose ?? "slow", km: b.km ?? kmToFinish, back: { order: b.heading, power: b.power, seq: orderSeq }, turned: b.chose === "dodge" };
}
/** The day that was on the screen when a voyage that came back was left (null if its save doesn't say). */
let keptLeft: number | null = null;
if (!SPECTATE && !PRACTICE && !THEIRS)
  new VoyageKeeper(
    () => {
      const st = page.ready ? page.status : null;
      if (!st) return null;
      // `seen` is the picture's day (the simulator runs ahead of it); `orders` changes when an order goes.
      return { day: st.day, seen: hour / 24, over: st.over, boat: sailedAs(), toGoKm: st.boat.km_to_finish, rate: rate === REAL_TIME ? SAVED_REAL_TIME : rate, challenge: page.challenge, orders: JSON.stringify([order, power, sailOrder, engineOrder, slowedFor()]), order: mode === "hands_on" && !linkCut ? { heading: order, power, sails: sailOrder, engine: engineOrder } : null, back: slowedFor() };
    },
    () => game.savedCode(), // the code rides on the last run or order: no turn of the worker (speed, 14 Nov)
  ).start();
/** ?hour=21 sets the practice clock (Annapolis local time, April): for dusk and night looks. Default 10 am. */
const PRACTICE_SHIFT_H = Number.isFinite(Number(params.get("hour"))) && params.get("hour") !== null ? Number(params.get("hour")) - 10 : 0;
let practiceWind: { u: number; v: number } | null = null;
let practiceN = 0;
/** Where the practice spell began (the boat is there plus the wheel's x, y), or null. */
/** At the dock before a crossing of your own, and on her way out of the harbour (helm/dock.ts): display
 *  only. Off unless asked for with ?dock=1 (John, 24 Nov 2026, of the harbour behind the Set sail card: "it looks
 *  terrible"): the card opens on the open sea until the harbour is good enough to show. docs/qa/harbour-off-2026-11.md. */
let dock: Dock | null = !shared && !SPECTATE && !PRACTICE && !SPOT && params.get("dock") === "1" ? new Dock() : null;
/** Arriving at a dock in Portugal (helm/dock.ts): after the finish scene she comes alongside a pontoon at Cascais.
 *  Display only, after the clock has stopped. Null until then, and on a copy of the site without Cascais's town. */
let landing: Dock | null = null;
/** The dock's own view (dockView): the camera beside her is left as it is, so a change of boat on the card, a
 *  phone's step back and a drag all work on it as ever, and the open sea opens on the view it always had. */
let dockSwing: number | null = null;
/** How far she has turned since she lay at the pier (rad): the camera beside her turned with her, and turns back at the cut. */
let dockTurn = 0;
const dockHand = new THREE.Vector3();
let dockViewOn = false;
const DOCK_UP = new THREE.Vector3(0, 1, 0);
/** For this frame's picture: from the camera beside her, swung round to look past her at the pier and the
 *  town, and stood back to take in the harbour. Put back after the picture is drawn (dockViewOff). */
function dockView(): void {
  dockHand.copy(camera.position);
  const off = camera.position.clone().sub(controls.target);
  // Leaving, the view turns with her from where it first looked; arriving, it holds its compass bearing, the town behind her all the way in.
  if (landing) dockSwing = Math.atan2(-off.x, off.z) - THREE.MathUtils.degToRad(LANDING_LOOK);
  else if (dockSwing === null) dockSwing = Math.atan2(-off.x, off.z) - THREE.MathUtils.degToRad(DOCK_LOOK);
  off.applyAxisAngle(DOCK_UP, dockSwing).multiplyScalar(DOCK_PULL);
  camera.position.copy(controls.target).add(off);
  camera.lookAt(controls.target);
  dockViewOn = true;
}
function dockViewOff(): void {
  if (!dockViewOn) return;
  dockViewOn = false;
  camera.position.copy(dockHand);
  camera.lookAt(controls.target);
}
let dockLeftAt = 0;
/** The dock is left behind: the picture is the open sea at the drop point from the next frame. */
function endDock(): void {
  if (!dock) return;
  dock = null;
  page.dock = "";
  // The camera beside her turned with her on the way out: turned back, and her bow where it points before
  // any start (east), the open sea opens exactly as it does without the dock.
  const off = camera.position.clone().sub(controls.target).applyAxisAngle(DOCK_UP, -dockTurn);
  camera.position.copy(controls.target).add(off);
  dockTurn = 0;
  smoothYaw = 0;
  document.body.classList.remove("docked", "docking");
  $("dockbanner").hidden = true;
}
/** Wait this long, or until a key or a click. */
const skip = (ms: number) =>
  new Promise<void>((done) => {
    const end = (e?: Event) => {
      // A held key, or a bare Shift or Ctrl, is not a wish to move on.
      if (e instanceof KeyboardEvent && (e.repeat || ["Shift", "Control", "Alt", "Meta"].includes(e.key))) return;
      clearTimeout(timer);
      removeEventListener("keydown", end);
      removeEventListener("pointerdown", end);
      done();
    };
    const timer = setTimeout(() => end(), ms);
    addEventListener("keydown", end);
    addEventListener("pointerdown", end);
  });
/** The leaving is watched (a click or key moves on once the simulator is ready), then the view
 *  fades to the drop point with the cut's words, which say plainly that the Bay is skipped. */
async function dockCut(): Promise<void> {
  if (!dock) return;
  // By the wall clock, not her own: a slow computer draws few frames, and must not wait longer for it.
  await skip(Math.max(0, DOCK_MIN_S * 1000 - (performance.now() - dockLeftAt)));
  const cut = $("dockcut");
  cut.hidden = false;
  requestAnimationFrame(() => cut.classList.add("in"));
  await new Promise((r) => setTimeout(r, 650));
  endDock();
  $("loading").hidden = true;
  await skip(2600);
  cut.classList.remove("in");
  setTimeout(() => (cut.hidden = true), 700);
}
/** After the finish scene: the view moves on to Cascais and she comes alongside in the marina, the old town
 *  behind her; the results follow, with her still in view behind them. Nothing here is timed or simulated: the
 *  clock stopped at the finish line, 330 km out, and the words say so. Without Cascais's town on this copy of
 *  the site (or with ?dock=0) there is no scene (this arrival is on by default; only the harbour at the start needs ?dock=1), and the results come up off Cabo da Roca as before. */
async function landingScene(): Promise<void> {
  if (!land?.has("lisbon") || params.get("dock") === "0") return;
  // Is the town on this copy of the site at all? Asked before anything is shown, so a site without it
  // goes straight to the results as it always did, with no dark card promising Cascais.
  const there = await fetch("./land/cascais.json", { method: "HEAD" })
    .then((r) => r.ok && !(r.headers.get("content-type") ?? "").includes("text/html"))
    .catch(() => false);
  if (!there) return;
  land.askTown("lisbon");
  const cut = $("landcut");
  cut.hidden = false;
  requestAnimationFrame(() => cut.classList.add("in"));
  await new Promise((r) => setTimeout(r, 650));
  landing = new Dock(LANDING_WAY, spec.cruiseSpeed, true);
  // Behind the words: the town is fetched and stood on its ground. No town within a few seconds: no scene.
  const t0 = performance.now();
  while (!(land.shown.place === "lisbon" && land.shown.detail === "done") && performance.now() - t0 < 8000) await new Promise((r) => setTimeout(r, 100));
  const town = land.shown.place === "lisbon" && land.shown.buildings > 0;
  if (!town) landing = null;
  else await skip(Math.max(0, 2600 - (performance.now() - t0)));
  cut.classList.remove("in");
  setTimeout(() => (cut.hidden = true), 700);
  if (!landing) return;
  landing.leave();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) landing.sailed = landing.length; // no moving scene: she is alongside at once
  page.scene = "landing";
  page.landing = true;
  document.body.classList.add("arriving");
  $("landbanner").hidden = false;
  await skip(LANDING_S * 1000);
  $("landbanner").hidden = true;
  document.body.classList.remove("arriving");
  page.scene = "";
}
let practiceAt: LatLon | null = null;
/** The last place the boat was, so the view stays put between runs. */
let practiceHere: LatLon | null = null;
let practiceCourse: Course | null = null;
let practiceBreeze: Breeze = SS.breeze;
let depths: BayDepths | null = null;
const depthsReady = BayDepths.create().then((d) => {
  depths = d;
  showProloguePick();
  return d;
});
const buoys = new Buoys();
scene.add(buoys.group);
// Time trials (Elena approved 12 Nov): your best run's ghost, the course you last sailed.
const ghost = new Ghost();
scene.add(ghost.group);
// The other boat in a race, on the water while she is near enough to see (M2, R4).
const rival = new Rival();
scene.add(rival.group);
let rivalTagDue = false;
const rivalTagAt = new THREE.Vector3();
/** Her name and how far off she is, above her: a small boat a few hundred metres off is hard to find in a seaway. */
function placeRivalTag(): void {
  rivalTagDue = false;
  const tag = $("rivaltag");
  const p = rival.tagPoint(rivalTagAt)?.project(camera);
  const show = !!p && p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1;
  tag.hidden = !show;
  if (!show) return;
  const m = page.rival.m;
  tag.firstElementChild!.textContent = page.race?.names[1] ?? ""; // a player's own name for a design: text only
  // Alongside at the start (the two launch from one spot) there is no distance worth giving.
  tag.lastElementChild!.textContent = m < 30 ? "" : m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
  tag.style.transform = `translate(${((p!.x + 1) / 2) * window.innerWidth}px, ${((1 - p!.y) / 2) * window.innerHeight}px) translate(-50%, -130%)`;
}
let ghostTrack: Track | null = null;
let lastTrial: CourseKind | null = null;
/** The wind direction of the run being sailed (ghosts are kept turned to a north wind). */
let trialFrom = 0;
(window as unknown as { __buoys: Buoys }).__buoys = buoys; // for the proof frames and tests
function windFrom(fromDeg: number, kn: number): { u: number; v: number } {
  const ms = kn / 1.943844;
  const toward = ((fromDeg + 180) * Math.PI) / 180;
  return { u: Math.sin(toward) * ms, v: Math.cos(toward) * ms };
}
async function practiceSpell(kind: CourseKind | "drill"): Promise<void> {
  practiceCardShut();
  buoys.set([]);
  if (kind === "drill" || !depths?.known) {
    const kinds = [
      { kn: 12, off: 90, name: "a reach: the wind from the side" },
      { kn: 10, off: 0, name: "a beat: the mark is upwind, so zigzag (tack) toward it" },
      { kn: 16, off: 165, name: "a run: the wind behind you" },
      { kn: 22, off: 70, name: "a fresh breeze: reef if she leans too far" },
    ];
    const k = kinds[practiceN++ % kinds.length];
    const from = (practiceN * 137) % 360; // a different compass each time
    practiceWind = windFrom(from, k.kn);
    // Mark bearing: `off` degrees from the wind; for a beat the mark is straight upwind and the
    // boat starts close-hauled.
    const mark = (from + k.off + 360) % 360;
    const heading = k.off === 0 ? (from + 50) % 360 : mark;
    practiceCourse = null;
    practiceAt = practiceHere = null;
    const ok = await wheel.start({ boatKey: "stock_cruiser31", heading, speedMs: 0, windU: practiceWind.u, windV: practiceWind.v, plan: "full", markBearing: mark });
    if (ok) {
      buoys.set([wheel.wheel!.markXY()]); // the drill's mark is a real buoy too
      banner(`Practice ${practiceN}: ${k.kn} knots, ${k.name}.`);
    }
    return;
  }
  // The triangle is laid to the wind, so any direction sails the same; the light run has a fixed wind so its times compare.
  const from = kind === "light" ? LIGHT_WIND_FROM : BAY_WINDS[Math.floor(Math.random() * BAY_WINDS.length)];
  const br = BREEZES[practiceBreeze];
  const trialKey = bestKey(kind, practiceBreeze);
  const stored = kind === "triangle" || kind === "light" ? readGhost(trialKey) : null;
  ghostTrack = stored ? turnTrack(stored, from) : null;
  trialFrom = from;
  lastTrial = kind;
  ghost.set(ghostTrack ? BUILDERS[spec.key](quality) : null);
  practiceWind = windFrom(from, br.kn);
  const c = kind === "triangle" ? triangle(from) : toTheLight();
  practiceCourse = c;
  practiceAt = practiceHere = c.start;
  depths.prefetch(c.start.lat, c.start.lon, 3000);
  const o = c.start;
  const gate = c.marks[c.marks.length - 1].gate;
  if (c.kind === "triangle") buoys.set(c.marks.slice(0, 2).map((m) => toXY(o, m)).concat([{ x: 0, y: 0 }]));
  else buoys.set(gate ? gate.map((g) => toXY(o, g)) : [], !!gate);
  const ok = await wheel.start({
    boatKey: "stock_cruiser31",
    heading: c.heading,
    speedMs: 0,
    windU: practiceWind.u,
    windV: practiceWind.v,
    plan: practiceBreeze === "fresh" ? "reef1" : "full",
    course: { marks: c.marks.map((m) => ({ ...toXY(o, m), name: m.name, gate: m.gate && ([toXY(o, m.gate[0]), toXY(o, m.gate[1])] as [XY, XY]) })), radiusM: c.radiusM },
    trial: kind === "triangle" || kind === "light" ? { best: ghostTrack } : undefined,
    depthAt: (x, y) => {
      const p = toLatLon(o, { x, y });
      depths!.prefetch(p.lat, p.lon);
      // The light's stones aren't in the survey: treat them as just awash.
      const s = toXY(THOMAS_POINT, p);
      if (Math.hypot(s.x, s.y) < LIGHT_STONES_M) return 0;
      return depths!.at(p.lat, p.lon);
    },
  });
  if (ok) {
    const point = (d: number) => ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"][Math.round(d / 45) % 8];
    banner(c.kind === "triangle" ? `The triangle · ${br.kn} knots from the ${point(from)}` : `To Thomas Point Light · ${br.kn} knots from the ${point(from)} · ${LIGHT_FINISH_WORDS}`);
  } else practiceAt = null;
}
function practiceEnded(r: WheelResult): void {
  const c = practiceCourse;
  if (practiceAt && wheelLast) practiceHere = toLatLon(practiceAt, wheelLast);
  practiceAt = null;
  buoys.set([]);
  ghost.set(null);
  $("r-medal").hidden = true;
  let head = c ? `${c.name[0].toUpperCase()}${c.name.slice(1)} · ${BREEZES[practiceBreeze].kn} knots` : "Practice sailing";
  let text = wheelSummary(r, null).replace(/ (Sail a minute|Sail at least a minute|Your voyage waited|She keeps your trim|For the next).*$/, "");
  let again: string | undefined;
  if (c) {
    const key = bestKey(c.kind, practiceBreeze);
    const pct = Math.round(r.share * 100);
    const trial = c.kind === "triangle" || c.kind === "light";
    if (r.aground) text = `Shallow water: her keel touched the bottom ${r.markTimes.length ? `after ${r.markTimes.length} of ${r.marks} marks` : "before the first mark"}, so this run ends here. Watch the depth at the top of the wheel panel and steer for deeper water.`;
    else if (!r.reached) text = `Handed back after ${runTime(r.seconds)}, with ${r.markTimes.length} of ${r.marks} marks. Try again?`;
    else if (c.kind === "triangle" || c.kind === "light") {
      const before = saveBest(key, r.seconds);
      if (r.track) saveGhost(key, turnTrack(r.track, -trialFrom));
      // The headline names the course and breeze, as the old practice card did; the medal and the time are said once, under it.
      medalCard(c.kind, r.seconds, before);
      head = `${c.kind === "triangle" ? "The triangle" : "Thomas Point Light"} · ${BREEZES[practiceBreeze].kn} knots`;
      text = `Her sails were set for ${pct}% of her best speed.`;
      // The first run has no ghost to race yet (Leo): "Try again"; after that, "Race your best run".
      again = before == null ? "Try again" : "Race your best run";
    } else {
      const before = saveBest(key, r.seconds);
      const pb = before == null ? "Your first time on this course in this breeze." : r.seconds < before ? `A new best (it was ${runTime(before)})!` : `Your best: ${runTime(before)}.`;
      text = `Finished ${c.name} in ${runTime(r.seconds)} of boat time. Her sails were set for ${pct}% of her best speed. ${pb}`;
    }
    // A time trial that didn't finish: the same course again (the course and wind are picked on the Set sail card, M1 piece 3).
    if (trial && !again) again = "Try again";
  }
  // The chase camera looked ahead of her, and stays where it was when the wheel lets go: bring it back onto
  // her, from the side it was on, so she is whole beside the card (on a phone, above it) and not a blur behind its glass (Elena).
  const from = camera.position.clone().setY(0);
  if (from.lengthSq() < 1) from.set(-1, 0, 1);
  const far = spec.length * (window.innerWidth < 700 ? 4.2 : 3.4);
  controls.target.set(0, spec.length * 0.12, 0);
  camera.position.copy(from.normalize().multiplyScalar(far)).setY(far * 0.32);
  // The one results card (M3): practice's headline, story and medal; no ocean chart, calls or details.
  $("r-head").textContent = head;
  $("r-story").textContent = text;
  $("r-next").replaceChildren();
  $("practice-what").hidden = true;
  openResults("practice", { again }, null, { settle: false });
}
/** A time trial's medal on the card, the time against your best and what the next medal needs. */
function medalCard(kind: "triangle" | "light", secs: number, before: number | null): void {
  const medal = medalFor(secs, kind, practiceBreeze);
  const box = $("r-medal");
  const m = box.querySelector<HTMLElement>(".medal")!;
  m.dataset.medal = medal ?? "";
  m.querySelector(".medal-name")!.textContent = medal ? MEDAL_WORDS[medal] : "Finished";
  const by = (d: number) => (d < 60 ? `${Math.round(d)} s` : trialClock(d));
  const vs = before == null ? "your first time" : secs < before ? `a new best, by ${by(before - secs)}` : `${by(secs - before)} slower than your best`;
  box.querySelector(".result-time")!.textContent = `${trialClock(secs)} · ${vs}`;
  const up: Medal | null = medal === "gold" ? null : medal === "silver" ? "gold" : medal === "bronze" ? "silver" : "bronze";
  box.querySelector(".result-next")!.textContent = up ? `${MEDAL_WORDS[up]}: under ${trialClock(medalTime(up, kind, practiceBreeze))}` : secs < ROBOT_SECS[kind][practiceBreeze] ? `Faster than the autopilot (${trialClock(ROBOT_SECS[kind][practiceBreeze])})` : `The autopilot: ${trialClock(ROBOT_SECS[kind][practiceBreeze])}. Beat it?`;
  box.hidden = false;
}
/** The results card closes: practice sails again, or goes back to the Set sail card. */
function practiceCardShut(): void {
  $("result").hidden = true;
  document.body.classList.remove("results");
}
/** Back to the Set sail card, Annapolis still picked with the course and breeze you last sailed (M1 piece 3). */
function practiceToCard(): void {
  practiceCardShut();
  $("start").hidden = false;
}
if (PRACTICE) {
  document.body.classList.add("practice");
  // The Set sail card is practice's front door too (M1 piece 3): it opens with Annapolis picked,
  // unless a link already chose (?go=1 with a course).
  $("start").hidden = params.get("go") === "1" && !!SS.course;
  useBoat("stock_cruiser31");
  // "Another course" goes back to the Set sail card; "Race your best run" (or "Try again") sails the same course again.
  $("r-course").addEventListener("click", practiceToCard);
  void depthsReady.then((d) => {
    page.practiceBay = d.known;
    if (d.known) {
      // Behind the Set sail card, the boat already off Annapolis with the town behind.
      practiceHere = ANNAPOLIS_COURSE;
      aimAt(290); // toward the town and the Naval Academy
      if (params.get("go") === "1" && SS.course) void practiceSpell(SS.course);
    } else if (params.get("go") === "1") void practiceSpell("drill"); // no Bay squares on this copy: the old drills
  });
}

// "Sail her out of the harbour" (Leo's plan, phase 2): before a voyage from Annapolis in a
// boat you can sail by hand, an optional spell out of the harbour to the open Bay. Then
// "four days later" the voyage starts at the Bay mouth exactly as without it: the trip
// down the Bay is skipped and doesn't count (said plainly on the card), and nothing of the
// spell reaches the simulator.
let prologueDone: ((r: WheelResult) => void) | null = null;
/** The boat key the start card would sail, if it can be sailed by hand. */
function handBoat(): string | null {
  const pick = chosenBoat();
  const k = pick === MINE ? String(startMine?.choices.base ?? "") : pick;
  return canTakeWheel(k) ? k : null;
}
function showProloguePick(): void {
  const can = !shared && $<HTMLSelectElement>("port").value === "annapolis" && !!handBoat() && !!depths?.known;
  $("prologuepick").hidden = !can;
  if (can) $("porthint").textContent = "Annapolis is up the Chesapeake Bay. The crossing starts at the Bay mouth, 4 days' sail down the Bay; that trip is skipped.";
}
async function runPrologue(boatKey: string): Promise<void> {
  const c = harbourExit();
  useBoat(boatKey); // the boat you'll sail, not the page's default kayak
  const from = HARBOUR_WINDS[Math.floor(Math.random() * HARBOUR_WINDS.length)];
  practiceWind = windFrom(from, BREEZES.good.kn);
  practiceCourse = c;
  practiceAt = practiceHere = c.start;
  depths!.prefetch(c.start.lat, c.start.lon, 4000);
  const o = c.start;
  buoys.set(c.marks.slice(0, -1).map((m) => toXY(o, m)));
  $("start").hidden = true;
  const ended = new Promise<WheelResult>((res) => (prologueDone = res));
  const ok = await wheel.start({
    boatKey,
    speed: 5, // about 20 boat-minutes, so about 4 minutes (Leo: the checkbox says so)
    backLabel: "Skip to the Bay mouth",
    heading: c.heading,
    speedMs: 0,
    windU: practiceWind.u,
    windV: practiceWind.v,
    plan: "full",
    course: { marks: c.marks.map((m) => ({ ...toXY(o, m), name: m.name })), radiusM: c.radiusM },
    depthAt: (x, y) => {
      const p = toLatLon(o, { x, y });
      depths!.prefetch(p.lat, p.lon);
      return depths!.at(p.lat, p.lon);
    },
  });
  if (!ok) {
    prologueDone = null;
    practiceAt = practiceHere = null;
    buoys.set([]);
    return;
  }
  banner("Out of Annapolis harbour · follow the marks to the open Bay · Esc skips");
  const r = await ended;
  const how = r.aground
    ? "She touched the bottom on the way out (no harm done: the harbour spell doesn't count)."
    : r.reached
      ? `You're out of the harbour: ${Math.max(1, Math.round(r.seconds / 60))} minutes at the wheel.`
      : "You skipped the rest of the way out.";
  $("prologue-sum").textContent = how;
  $("prologue-end").hidden = false;
  await new Promise<void>((res) => $("prologue-go").addEventListener("click", () => res(), { once: true }));
  $("prologue-end").hidden = true;
  practiceAt = practiceHere = null;
}
function prologueEnded(r: WheelResult): void {
  const done = prologueDone;
  prologueDone = null;
  practiceAt = null;
  buoys.set([]);
  $("practice-what").hidden = true;
  done?.(r);
}

/** How high the boat's rig stands above the water (m), from the model once it's loaded. */
const rigBox = new THREE.Box3();
let rigFor: unknown = null;
let rigTopM = 0;
function rigTop(): number {
  if (model && rigFor !== model.root) {
    rigBox.setFromObject(model.root);
    if (Number.isFinite(rigBox.max.y) && rigBox.max.y > 0.5) {
      rigTopM = rigBox.max.y - model.root.position.y;
      rigFor = model.root;
    }
  }
  return rigTopM || spec.length * 1.5; // GUESS until the model is in
}
// The sailing camera at the wheel (src/helm/chaseCam.ts; Elena approved the plan). V switches to
// the old orbit view and back; dragging the view takes it over until 4 s after you let go.
const chase = new ChaseCam();
controls.addEventListener("start", () => chase.drag(true));
controls.addEventListener("start", () => knockCut?.cancel()); // a hand on the view takes the camera back
controls.addEventListener("end", () => chase.drag(false));
const chaseLook = new THREE.Vector3();
let wheelFov = false;
/** Thomas Point Light from the boat, on the run to it (the camera's second subject); null otherwise. */
function lightAhead(): { bearing: number; distM: number; spanDeg?: number; leanDeg?: number } | null {
  const w = wheel.wheel;
  if (!w || !wheelNow || practiceCourse?.kind !== "light" || w.s.mark < practiceCourse.marks.length - 1) return null;
  const m = w.markXY();
  const here = wheelNow;
  const bearingOf = (p: XY) => ((Math.atan2(p.x - here.x, p.y - here.y) * 180) / Math.PI + 360) % 360;
  const distM = Math.hypot(m.x - here.x, m.y - here.y);
  const light = bearingOf(m);
  // Near the end, frame the light and its finish gate together: aim at the middle of the group, wide enough for all of it.
  const ends = practiceAt && distM < GATE_TAG_M ? practiceCourse.marks[practiceCourse.marks.length - 1].gate?.map((p) => bearingOf(toXY(practiceAt!, p))) : undefined;
  if (!ends) return { bearing: light, distM };
  const rel = [light, ...ends].map((b) => ((((b - light) % 360) + 540) % 360) - 180);
  const lo = Math.min(...rel);
  const hi = Math.max(...rel);
  return { bearing: (light + (lo + hi) / 2 + 360) % 360, distM, spanDeg: hi - lo, leanDeg: -(lo + hi) / 2 };
}
// ---------- the on-board view (helm/onboard.ts): the camera rides the boat ----------
let onboard = false;
const ob = { yaw: 0, pitch: 0, fov: LOOK.fov, hand: null as { off: THREE.Vector3; fov: number } | null, drag: null as { id: number; x: number; y: number } | null };
const obEye = new THREE.Vector3();
const obQ = new THREE.Quaternion();
const obTurn = new THREE.Quaternion();
const AXIS_Y = new THREE.Vector3(0, 1, 0);
const AXIS_X = new THREE.Vector3(1, 0, 0);
/** The view can be on board now: at sea in a game, with no other camera (the wheel's, the cinematic, the finish scene, a card) in charge. */
function onboardOk(): boolean {
  return page.ready && !!model && !wheel.on && !cine.on && !arrival && !page.card && page.scene !== "arrival" && !lifted;
}
function setOnboard(on: boolean, quiet = false): void {
  if (on === onboard || (on && !onboardOk())) return;
  onboard = on;
  page.onboard = on;
  controls.enabled = !on; // the drag is the head's now, not the orbit's
  ob.drag = null;
  document.body.classList.toggle("onboard", on);
  $("boardbtn").setAttribute("aria-pressed", String(on));
  if (on) {
    ob.hand = { off: camera.position.clone().sub(controls.target), fov: camera.fov };
    ob.yaw = ob.pitch = 0;
    camera.fov = ob.fov;
    if (!quiet) note(boardWords(eyeFor(spec).kind), `Day ${(hour / 24).toFixed(1)}`, TONE_COLOUR.info);
  } else if (ob.hand) {
    // Back to the camera beside her, where it was.
    camera.fov = ob.hand.fov;
    camera.position.copy(controls.target).add(ob.hand.off);
    camera.up.set(0, 1, 0);
    controls.update();
  }
  camera.updateProjectionMatrix();
}
/** One frame on board: the eye at its place on her, moving as she moves, the head turned as dragged. */
function onboardCamera(): void {
  if (!model) return;
  const e = eyeFor(spec);
  camera.position.copy(model.root.localToWorld(obEye.set(e.x, e.y, 0)));
  // Reduced motion: her heading only, the horizon level.
  if (stillCamera) obQ.setFromAxisAngle(AXIS_Y, smoothYaw ?? 0);
  else model.root.getWorldQuaternion(obQ);
  obQ.multiply(obTurn.setFromAxisAngle(AXIS_Y, -Math.PI / 2 - THREE.MathUtils.degToRad(ob.yaw)));
  obQ.multiply(obTurn.setFromAxisAngle(AXIS_X, THREE.MathUtils.degToRad(ob.pitch - e.down)));
  camera.quaternion.copy(obQ);
  if (camera.fov !== ob.fov) {
    camera.fov = ob.fov;
    camera.updateProjectionMatrix();
  }
}
renderer.domElement.addEventListener("pointerdown", (e) => {
  // One finger or the mouse turns the head: a second finger down is ignored, not a fight between the two.
  if (onboard && !ob.drag) ob.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
addEventListener("pointermove", (e) => {
  if (!onboard || !ob.drag || e.pointerId !== ob.drag.id) return;
  const v = dragLook(ob.yaw, ob.pitch, e.clientX - ob.drag.x, e.clientY - ob.drag.y, innerHeight, ob.fov);
  ob.yaw = v.yaw;
  ob.pitch = v.pitch;
  ob.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
const dragEnd = (e: PointerEvent) => {
  if (ob.drag && e.pointerId === ob.drag.id) ob.drag = null;
};
addEventListener("pointerup", dragEnd);
addEventListener("pointercancel", dragEnd);
renderer.domElement.addEventListener(
  "wheel",
  (e) => {
    if (onboard) ob.fov = lensAfterWheel(ob.fov, e.deltaY);
  },
  { passive: true },
);
$("boardbtn").addEventListener("click", () => setOnboard(!onboard));
function wheelCamera(dt: number, t: number): void {
  if (cine.on) return; // the cinematic owns the lens
  const ours = !!wheelNow && chase.on;
  // Ease the lens in and out (45 is the page's own).
  const fov = ours ? chase.fov : 45;
  if (ours || wheelFov) {
    camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt / 0.6));
    if (Math.abs(camera.fov - fov) < 0.05) camera.fov = fov;
    camera.updateProjectionMatrix();
    wheelFov = camera.fov !== 45;
  }
  if (!wheelNow || !wheel.wheel) {
    chase.reset();
    return;
  }
  // Compose in the screen above the wheel strip and below the top bar and goal banner.
  const strip = document.getElementById("wheel")?.getBoundingClientRect();
  const goal = document.getElementById("wheel-goal")?.getBoundingClientRect();
  const frame = { w: innerWidth, h: innerHeight, top: goal && goal.height ? goal.bottom + 6 : 50, bottom: strip && strip.height ? strip.top - 6 : innerHeight - 70, fovDeg: CHASE_FOV };
  const s = chase.update(dt, wheelNow.heading, wheel.wheel.twa(), spec.length, rigTop(), frame, stillCamera, lightAhead());
  if (!s) return;
  // A hand on the camera: a chase boat's slow bob (none with reduced motion).
  const bob = stillCamera ? 0 : Math.sin(t * 0.6) * 0.25 + Math.sin(t * 1.7 + 1) * 0.08;
  camera.position.lerp(chaseLook.set(s.pos[0], s.pos[1] + bob, s.pos[2]), s.blend);
  controls.target.lerp(chaseLook.set(s.look[0], s.look[1], s.look[2]), s.blend);
}

for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>(".practice-note .info")))
  b.addEventListener("click", () => {
    const more = b.nextElementSibling as HTMLElement;
    more.hidden = !more.hidden;
    b.setAttribute("aria-expanded", String(!more.hidden));
  });
// One "Credits" link in place of the long line (Elena); the full text opens on a click.
$("credbtn").addEventListener("click", () => {
  const t = $("credtext");
  t.hidden = !t.hidden;
  $("credbtn").setAttribute("aria-expanded", String(!t.hidden));
});
/** The run's one-line banner under the goal: says what this is, then gets out of the way. */
let flashTimer = 0;
function banner(text: string): void {
  const el = $("practice-what");
  el.textContent = text;
  el.hidden = false;
  el.style.opacity = "1";
  clearTimeout(flashTimer);
  flashTimer = window.setTimeout(() => {
    el.style.opacity = "0";
    flashTimer = window.setTimeout(() => (el.hidden = true), 900);
  }, 6000);
}

// A small pointer to the next mark (Leo): over it when it's in view, at the screen's edge when it isn't.
/** The in-view tag fades between these distances (m): the real-size buoy is easy to see by then. GUESS */
const MARK_TAG_FADE_M = 200;
const MARK_TAG_GONE_M = 70;
/** Beyond this (m) the in-view tag stays orange: the buoy is too small to see there. GUESS (Leo) */
const MARK_TAG_FAR_M = 300;
const markV = new THREE.Vector3();
/** Within this of Thomas Point Light (m), the mark tag points at the finish gate instead. GUESS */
const GATE_TAG_M = 2500;
/** The middle of the light run's finish gate, metres east and north of the course start; null on other courses. */
function gateMid(): XY | null {
  const gate = practiceCourse?.kind === "light" && practiceAt ? practiceCourse.marks[practiceCourse.marks.length - 1].gate : undefined;
  if (!gate || !practiceAt) return null;
  const [g0, g1] = gate.map((p) => toXY(practiceAt!, p));
  return { x: (g0.x + g1.x) / 2, y: (g0.y + g1.y) / 2 };
}
function markPointer(): void {
  const el = $("markptr");
  const w = wheel.wheel;
  if (!wheelNow || !w || $("wheel-goal").hidden) {
    el.hidden = true;
    return;
  }
  let m = w.markXY();
  camera.updateMatrixWorld();
  // Over a buoy's top; over the lighthouse's lantern (it's 13 m up), so the tag never hides the light itself.
  let atLight = practiceCourse?.kind === "light" && w.s.mark >= practiceCourse.marks.length - 1;
  // Near the light the tag moves to the finish gate between the two yellow marks east of it,
  // so the way to finish is plain (the camera keeps the light itself in the frame).
  const g = atLight ? gateMid() : null;
  const toGate = !!g && w.distToMark() < GATE_TAG_M;
  if (g && toGate) {
    m = g;
    atLight = false;
  }
  markV.set(m.x - wheelNow.x, atLight ? 24 : 3, -(m.y - wheelNow.y)).project(camera);
  const behind = markV.z > 1;
  let x = behind ? -markV.x : markV.x;
  let y = behind ? -markV.y : markV.y;
  const inView = !behind && Math.abs(x) < 0.95 && Math.abs(y) < 0.9;
  if (!inView) {
    const k = 0.9 / Math.max(Math.abs(x), Math.abs(y), 1e-6);
    x *= k;
    y = Math.max(-0.7, Math.min(0.75, y * k)); // keep clear of the strip and the banner
  }
  el.hidden = false;
  el.dataset.edge = inView ? "" : x < -0.85 ? "left" : x > 0.85 ? "right" : y < 0 ? "down" : "up";
  const d = toGate ? Math.hypot(m.x - wheelNow.x, m.y - wheelNow.y) : w.distToMark();
  // Over the buoy it's a quiet tag that fades once the buoy is plain to see (Elena, 12 Nov);
  // at the edge it stays a bold orange arrow, as that's the only way to find the mark.
  // Far off the buoy is a speck: keep the mark's orange so it reads as the mark (Leo); quiet once the buoy shows.
  el.toggleAttribute("data-far", inView && d > MARK_TAG_FAR_M);
  el.style.opacity = inView ? String(THREE.MathUtils.clamp((d - MARK_TAG_GONE_M) / (MARK_TAG_FADE_M - MARK_TAG_GONE_M), 0, 1)) : "1";
  const dist = d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d / 10) * 10} m`;
  el.textContent = toGate ? `Finish ${dist}` : dist;
  el.style.left = `${((x + 1) / 2) * innerWidth}px`;
  el.style.top = `${((1 - y) / 2) * innerHeight}px`;
}

/** Hand-trimmed watches this game, as hours from the start, for the chart. */
const trimWatches: [number, number][] = [];
function trimRanges(): [number, number][] | undefined {
  return trimWatches.length ? trimWatches : undefined;
}
/** The results card's line on the wheel spells (Sam's trim_watches / trim_gain_km). */
function trimLine(c: Card): string {
  const n = c.trim_watches ?? 0;
  if (!n || c.trim_gain_km == null) return "";
  const km = Math.abs(c.trim_gain_km);
  const amount = km < 0.05 ? "about nothing" : `about ${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
  const way = km < 0.05 ? "" : c.trim_gain_km > 0 ? " gained" : " lost";
  return `Your trimming at the wheel was worth ${amount}${way} over ${n} watch${n > 1 ? "es" : ""}, against the autopilot's own trim.`;
}
function wheelOffered(): boolean {
  return page.ready && !SPECTATE && !page.status?.over && mode === "hands_on" && canTakeWheel(spec.key) && !cine.on;
}
async function takeWheel(): Promise<void> {
  if (wheel.on || !wheelOffered()) return;
  wheelRate = quietFast ? DEFAULT_RATE : rate || lastRate; // a quiet stretch's faster time is not hers to come back to
  setRate(0, true);
  if (inFlight) await inFlight;
  const s = page.status;
  // The wind where the boat is now: the simulator's, or the track's at this hour.
  const r = rep();
  const hr = r ? Math.min(hour, lastHour(r)) : 0;
  // Last resort, at the very start: the forecast's first row (lead time zero).
  const f0 = lastForecast?.[0];
  const wu = s?.weather?.wind_u ?? (r ? valueAt(r, r.wind_u, hr) : null) ?? f0?.wind_u ?? null;
  const wv = s?.weather?.wind_v ?? (r ? valueAt(r, r.wind_v, hr) : null) ?? f0?.wind_v ?? null;
  if (!s || wu == null || wv == null) {
    note("There's no wind reading here yet: sail on a little, then take the wheel.", "At the wheel", TONE_COLOUR.warn);
    return setRate(wheelRate);
  }
  releaseKeys();
  const ok = await wheel.start({ boatKey: spec.key, heading: headingNow(), speedMs: s.boat.stw ?? 0, windU: wu, windV: wv, plan: s.sailing?.plan });
  if (!ok) return setRate(wheelRate);
  hideKeyHint();
  note("You have the wheel. Left/right steer; up pulls the sail in, down lets it out; R reefs. Sail to the mark, or Esc to hand back.", "At the wheel", TONE_COLOUR.info);
  showOrder();
}
$("b-wheel").addEventListener("click", (e) => {
  (e.currentTarget as HTMLElement).blur(); // the keys go to the wheel, not back to this button
  void takeWheel();
});
addEventListener("keydown", (e) => {
  const t = e.target as HTMLElement | null;
  // N: sound on or off, at the wheel or not (one key, one meaning: Elena).
  if (e.code === "KeyN" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !t?.closest?.("input, select, textarea") && document.body.classList.contains("sailing")) {
    e.preventDefault();
    sound.toggle();
    return;
  }
  // A "Your call" card: 1-3 pick, Esc takes the autopilot's (before the speed keys, which share 1-4).
  if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !t?.closest?.("input, select, textarea") && decisionKey(e)) {
    e.preventDefault();
    return;
  }
  // At the wheel (Rosa, src/helm/wheelSession.ts) the keys are the wheel's (practice has no game).
  if (wheel.on && !e.ctrlKey && !e.metaKey && !e.altKey && !t?.closest?.("input, select, textarea")) {
    if (e.code === "KeyV" && !e.repeat) {
      chase.on = !chase.on;
      note(chase.on ? "The chase camera." : "The deck view: drag to look around. V for the chase camera.", "At the wheel", TONE_COLOUR.info);
      e.preventDefault();
      return;
    }
    if (wheel.key(e, true)) e.preventDefault();
    return;
  }
  if (!page.ready || done() || busy || e.ctrlKey || e.metaKey || e.altKey || t?.closest?.("input, select, textarea, summary")) return;
  // Enter takes the wheel, unless a keyboard user has a button or link focused (then Enter presses it).
  if (e.code === "Enter" && !t?.closest?.("button:focus-visible, a:focus-visible") && wheelOffered()) {
    e.preventDefault();
    void takeWheel();
    return;
  }
  if (hud.key(e)) {
    e.preventDefault();
    return;
  }
  if (!e.repeat && e.code === "KeyL" && SPECTATE) {
    e.preventDefault();
    setLookUp(!lifted);
    return;
  }
  if (!e.repeat && e.code === "KeyC") {
    e.preventDefault();
    $("cinebtn").click();
    return;
  }
  if (!e.repeat && e.code === "KeyV") {
    e.preventDefault();
    setOnboard(!onboard);
    return;
  }
  const ax = keyAxis(e.code);
  if (e.code === "Space") {
    if (t?.closest?.("button")) return; // Space presses the focused button instead
    playerRate(rate ? 0 : lastRate, false);
  } else if (SPEED_KEYS[e.code]) playerRate(SPEED_KEYS[e.code]);
  else if (e.key === "?" || e.code === "KeyK") {
    hideKeyHint();
    hud.keys();
    e.preventDefault();
    return;
  } else if (ax && SPECTATE) return; // nothing to steer
  else if (ax) {
    // The autopilot sets its own power (#327); steering takes the boat off it.
    if (!(ax.axis === "power" && order === "auto") && !e.repeat) {
      axes[ax.axis].down(ax.dir, e.shiftKey, performance.now());
      hud.peekOrders(); // the drawer peeks open to show the dial moving
    }
  } else if (e.key === "Shift") {
    axes.heading.setFine(true);
    axes.power.setFine(true);
    return;
  } else return;
  e.preventDefault();
  hideKeyHint();
});
addEventListener("keyup", (e) => {
  if (wheel.on) {
    if (wheel.key(e, false)) e.preventDefault();
    return;
  }
  const ax = keyAxis(e.code);
  if (ax) axes[ax.axis].up(ax.dir, performance.now());
  else if (e.key === "Shift") {
    axes.heading.setFine(false);
    axes.power.setFine(false);
  }
});
/** The bearing the boat is being steered on now, when the order is "the finish" or "the route": where it's heading. */
function headingNow(): number {
  const s = page.status;
  if (!s) return 90;
  return Number.isFinite(s.boat.heading) ? s.boat.heading : bearing([s.boat.lat, s.boat.lon], (game.boat?.course.target ?? [39.5, -13.5]) as [number, number]);
}

/** "Until something happens": a big change from now, or an order arriving, at most 3 days. */
function untilOptions(): Record<string, number | boolean> {
  const st = page.status;
  const soc = st?.boat.soc ?? 1;
  const w = st?.weather;
  const wind = w ? Math.hypot(w.wind_u, w.wind_v) : 0;
  // No hours: the simulator stops by itself after 3 days of quiet sailing.
  const o: Record<string, number | boolean> = { breakdown: true };
  // Only the 20% reserve stops the clock: a big drop is a note that doesn't pause (batteryNote;
  // Leo, Rosa, 12 Nov: a stop with nothing to choose becomes a toast).
  if (soc > 0.2) o.soc_below = 0.2;
  // Not within 36 h of a storm call either: "the wind is getting up" a day after a card about the
  // same blow was one stop too many (Rosa's feel write-up, Maya's pick 8, 14 Nov).
  if (wind < 15 && (st?.day ?? 0) * 24 - asked.gale >= STORM_QUIET_H) o.wind_above = 17; // a gale coming (17 m/s is 33 knots); not again while it blows
  // A challenge's big call: stop the clock on its day, so it's asked then and not days later.
  const m = mission();
  if (st && m?.goal.call_day != null && !asked.mission && st.day < m.goal.call_day) o.hours = Math.max(0.5, (m.goal.call_day - st.day) * 24);
  return o;
}

// ---------- decisions (#328) ----------
// The clock stops for choices, not only for things that already happened: a gale in the
// forecast, a night that could run the battery flat, the Gulf Stream. Each is asked once
// per spell (a gale is not asked again for 2 days, a night for a day, the Stream until you
// leave it). Hands on only: from base, orders go by satellite and the forecast is the same.
/** `order`: what the choice would steer, so the card can show its forecast stake against the ghost. */
type Choice = {
  label: string;
  title: string;
  act: () => Promise<void> | void;
  order?: { heading: Heading | "clear"; power?: number };
  /** The label once the forecast tag is beside it: no claims ("safer", "fastest") the forecast may contradict. */
  plain?: string;
  /** The option in running text, for a note ("Riding it"). */
  gist?: string;
  /** What it does, for Esc (helm/escChoice.ts): hands her to the autopilot, or changes nothing.
   * An option whose order is the autopilot's needs no mark. */
  esc?: "auto" | "keep";
  /** On a storm card: which of its options this is (helm/stormCall.ts). */
  storm?: "hold" | "dodge" | "slow";
};
/** look: the compass bearing of the problem (the gale, the Stream), for the camera to turn to as the call nears. */
type Decision = { kind: string; text: string; choices: Choice[]; look?: number; intro?: string };
/** Compass bearing (deg) of a vector given as east and north parts. */
const compassOf = (east: number, north: number): number => ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
/** Hours after a storm call with no "wind is getting up" stop. */
const STORM_QUIET_H = 36;
const asked = { gale: -Infinity, night: -Infinity, stream: false, mission: false, azores: false, islands: -Infinity, sprint: { stretch: false, day: false } };
/** The Stream call, to say what it bought three days later (Leo): when, what, and the lead then. */
/** since: how the payoff opens when later calls are folded in; after: hours until it is told. */
/** now: the whole opening when told alone, before "she's now ... the ghost" (the push's words, Elena). */
let streamCall: { h: number; chose: string; lead: number; later: string[]; since?: string; after?: number; now?: string } | null = null;
/** A later call made before the Stream's three days were up, so its debrief credits both (Leo). */
const alsoCalled = (what: string) => streamCall?.later.push(what);
/** The challenge's call, once made: which, and when (voyage hours), for the toast two days on. */
let missionCall: { key: string; h: number } | null = null;
const KT = 1.943844; // knots per m/s
const GALE_MS = 17; // 33 knots, gale force
const BIG_WAVES_M = 4;

function towards(u: number, v: number): string {
  const names = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
  return names[Math.round(((Math.atan2(u, v) * 180) / Math.PI + 360) / 45) % 8];
}

const kmh = (ms: number) => `${Math.round(ms * KT)} knots (about ${Math.round((ms * 3.6) / 5) * 5} km/h)`;
function inWords(hours: number): string {
  if (hours < 18) return `in about ${Math.max(1, Math.round(hours))} hours`;
  const d = Math.round((hours / 24) * 2) / 2;
  return d <= 1 ? "in about a day" : d === 1.5 ? "in about a day and a half" : `in about ${d % 1 ? `${Math.floor(d)} and a half` : d} days`;
}
/** The storm being sailed through after a "Your call", to say how it went once it's past (Leo). */
/** back: the order and power from before "slow down and ride it out", to go back to once it has passed (#654). */
/** arrives: the voyage hour the forecast first had it rough, so "it has passed" is not said before it has come.
 *  turned: what she goes back to is a course (a dodge), not only a power. */
let spell: { kind: string; h: number; chose: string; km: number; back?: Slowed; arrives?: number; turned?: boolean } | null = null;
/** The last blow you answered, so a second like it isn't asked again (Leo). */
let lastStorm: { kind: string; peakH: number; chose: string } | null = null;
/** Whether a spell's "go back to" still stands (no order given since). */
const slowedNowFor = (sp: { back?: Slowed } | null) => afterBlow(sp?.back ?? null, orderSeq);
/** At most one "Your call" per 2 voyage days (Leo's cadence guard), bar a clearly worse threat. */
const MIN_CALL_GAP_H = 48;

/** The decision due now, if any. */
function decisionDue(st: Status, fc: ForecastRow[] | null): Decision | null {
  if (mode !== "hands_on" || st.over || THEIRS || st.no_link) return null;
  const h = st.day * 24;
  const w = st.weather;
  const motors = !st.sailboat && st.power_w > 0;
  const carryOn: Choice = { label: "Carry on as I am", title: "Keep the order you have", act: () => undefined, esc: "keep" };
  // A challenge's one big call (Sandy: run east, or south-east?), once, on its day.
  const m = mission();
  const call = m && CALLS[m.id];
  if (m && call && m.goal.call_day != null && !asked.mission && st.day >= m.goal.call_day) {
    asked.mission = true;
    return {
      kind: "mission",
      text: call.text,
      choices: call.options.map((o) => ({
        label: o.label,
        title: o.title,
        esc: o.heading === "auto" ? ("auto" as const) : undefined,
        act: () => {
          missionCall = { key: o.key, h };
          return o.heading === "auto" ? setOrder("auto") : setOrder(o.heading, o.power ?? power);
        },
      })),
    };
  }
  // Two days after it: what the call bought you, against the ghost.
  if (missionCall && h - missionCall.h >= 48) {
    const text = callToast(missionCall.key, st.lead_km);
    whenAt(h, () => note(text, `Day ${st.day.toFixed(1)}`, TONE_COLOUR.good));
    missionCall = null;
  }
  const nowWind = w ? Math.hypot(w.wind_u, w.wind_v) : 0;
  const t0 = utc(st.boat.t);
  const ahead = (fc ?? []).map((r) => ({ ...r, ah: (utc(r.t) - t0) / 3.6e6 }));
  const rough = (r: ForecastRow) => Math.hypot(r.wind_u, r.wind_v) >= GALE_MS || r.hs >= BIG_WAVES_M;
  // After a storm call: once it has blown over, say how the choice went.
  // With no link she can't hear an order: a "ride it out" waits for the link before it is told and undone.
  if (spell && !(linkCut && afterBlow(spell.back ?? null, orderSeq)) && h - spell.h >= 18 && h >= (spell.arrives ?? 0) && nowWind < GALE_MS - 4 && (w?.hs ?? 0) < BIG_WAVES_M - 1 && !ahead.some((r) => r.ah > 0 && r.ah <= 12 && rough(r))) {
    const flat = (game.boat?.events ?? []).filter((e) => e.kind === "capsize" && e.h >= spell!.h).length;
    const verb: Record<string, string> = { hold: "held your course", dodge: "turned away from the worst of it", slow: "slowed down to ride it out" };
    const gone = spell.kind === "gale" ? "The gale has passed" : "The big waves have passed";
    const how = flat ? `you were knocked flat ${flat === 1 ? "once" : `${flat} times`}` : "you stayed upright";
    const made = Math.round(spell.km - st.boat.km_to_finish);
    const progress = made > 0 ? `made ${made.toLocaleString()} km towards the finish since` : `the weather pushed you back ${(-made).toLocaleString()} km`;
    // "Ride it out" ends when it has passed (#654): back to the order from before, unless you changed it since.
    const back = afterBlow(spell.back ?? null, orderSeq);
    const restored = back ? ` ${backWords(back, !!spell.turned)}` : "";
    const text = `${gone}. You ${verb[spell.chose] ?? "carried on"}: ${how}, and ${progress}.${spell.chose === "dodge" && !back ? " Aim at the finish again when you're ready." : ""}${restored}`;
    whenAt(h, () => note(text, `Day ${st.day.toFixed(1)}`, flat ? TONE_COLOUR.warn : TONE_COLOUR.good));
    spell = null;
    if (back) {
      $<HTMLInputElement>("power").value = String(Math.round(back.power * 100));
      void setOrder(back.order, back.power);
    }
  }
  // Gale or big waves in the next 2 days, while it's not blowing yet.
  if (fc && nowWind < GALE_MS - 2 && (w?.hs ?? 0) < BIG_WAVES_M - 0.5 && h - asked.gale >= 48) {
    const rows = ahead.filter((r) => r.ah > 0 && r.ah <= 48);
    const bad = rows.find(rough);
    if (bad) {
      asked.gale = h;
      const peakW = Math.max(...rows.map((r) => Math.hypot(r.wind_u, r.wind_v)));
      const peakH = Math.max(...rows.map((r) => r.hs));
      const kind = peakW >= GALE_MS ? "gale" : "waves";
      // At most one call per 2 voyage days, and the same kind of blow isn't asked twice: the
      // last answer stands, and a toast says so (Leo). Only a clearly worse threat asks again:
      // a gale after big waves, or a peak a metre or more higher than the one last answered.
      const worse = !lastStorm || (kind === "gale" && lastStorm.kind === "waves") || peakH >= lastStorm.peakH + 1;
      if (!worse) {
        if (lastStorm) {
          const still = order === "auto" ? "she holds her course on the autopilot" : lastStorm.chose === "slow" && power <= 0.1 ? "still slowing down, as you chose" : lastStorm.chose === "dodge" && spell?.chose === "dodge" && !!slowedNowFor(spell) ? "still dodging, as you chose" : "your order stands";
          const text = `More ${kind === "gale" ? "gale" : "big waves"} ahead ${inWords(bad.ah)} (waves up to ${peakH.toFixed(1)} m): ${still}.${order === "auto" ? "" : " Change it in Orders."}`;
          whenAt(h, () => note(text, `Day ${st.day.toFixed(1)}`, TONE_COLOUR.warn));
        }
        return null;
      }
      const toFinish = bearing([st.boat.lat, st.boat.lon], (game.boat?.course.target ?? [39.5, -13.5]) as [number, number]);
      const south = Math.round(((toFinish + 50) % 360) / 5) * 5;
      // The other way round (playtest, 17 Dec): the calmer water is not always to the south-east.
      const north = (Math.round(((toFinish - 50 + 360) % 360) / 5) * 5) % 360;
      const what = kind === "gale" ? "the gale" : "the waves";
      const did: Record<string, string> = { hold: `held course through ${what}`, dodge: `dodged ${what}`, slow: `slowed for ${what}` };
      const slowTo: Heading = order === "auto" ? "route" : order;
      // Still slowed from an earlier blow (its "ride it out" order is the last one given): what she goes back to.
      const slowedNow = () => afterBlow(spell?.back ?? null, orderSeq);
      const call = (chose: string, act: (was: { order: Heading; power: number } | null) => Promise<void> | void) => () => {
        // Still slowed from an earlier blow and holding course through this one: what to go back to carries over.
        const was = slowedNow();
        const carried = chose === "hold" && was ? spell!.back : undefined;
        // Eased off for the night when the card came: what she goes back to is the power from before the night.
        const eased = nightEase && order === nightEase.order && Math.abs(power - EASE_POWER) < 1e-6 ? nightEase.power : power;
        const before = was ?? { order, power: eased };
        const turnedBefore = !!spell?.turned;
        // The blow is forecast, not here yet: the spell is not over before it has come (review of #687:
        // "it has passed" 18 hours after a card asked 42 hours ahead turned her back into the blow).
        spell = { kind, h, chose, km: st.boat.km_to_finish, back: carried, arrives: h + bad.ah, turned: chose === "dodge" || (!!carried && turnedBefore) };
        lastStorm = { kind, peakH, chose };
        alsoCalled(did[chose]);
        const done = act(was);
        // The slow order is in (setOrder counts it at once): hers to undo only while it is the last one given.
        if (chose === "slow") {
          spell.back = { ...before, seq: orderSeq };
          nightEase = null; // a night's "ease off" before it: the storm's order has taken its place
        }
        // A dodge ends when the blow has passed too (playtest, 18 Dec 2026): left on "Turn north (020°)",
        // a cautious player sailed it for a week and ran aground on Nova Scotia on day 13.1.
        if (chose === "dodge") {
          spell.back = { ...before, seq: orderSeq };
          nightEase = null;
        }
        return done;
      };
      const choices: Choice[] = [
        // Stakes from the same 4-day look; "waves to X m" beside each is the risk side (Maya).
        // With the forecast beside them the labels carry no claims: on 23 Apr the 120° "dodge"
        // forecast 214 km gained AND 0.6 m bigger waves, so "safer, a longer way round" was
        // wrong on both counts (Sam, 12 Nov). The tag says which is faster and which rougher.
        { label: "Hold course: fastest, but a knockdown is likelier", plain: order === "auto" ? "Hold course (same as the ghost)" : "Hold course", title: "Sail on through it", act: call("hold", () => undefined), order: { heading: order, power }, esc: "keep", storm: "hold" },
        { label: `Dodge south-east (${south}°): safer, but a longer way round`, plain: `Turn south-east (${south}°)`, title: "Steer away from the worst of it; she goes back to her course once it has passed", act: call("dodge", (was) => setOrder(south, was?.power ?? power)), order: { heading: south, power: slowedNow()?.power ?? power }, storm: "dodge" },
        { label: `Dodge ${compassWord(north)} (${String(north).padStart(3, "0")}°): safer, but a longer way round`, plain: `Turn ${compassWord(north)} (${String(north).padStart(3, "0")}°)`, title: "Steer away from the worst of it; she goes back to her course once it has passed", act: call("dodge", (was) => setOrder(north, was?.power ?? power)), order: { heading: north, power: slowedNow()?.power ?? power }, storm: "dodge" },
      ];
      if (motors && power > SLOW_POWER)
        choices.push({ label: "Slow down and ride it out (10% power): less pounding, saves battery, loses time", plain: "Slow down to 10% power and ride it out", title: "The motors ease off, and go back to what they were once it has passed", act: call("slow", () => setOrder(order === "auto" ? "route" : order, SLOW_POWER)), order: { heading: slowTo, power: SLOW_POWER }, storm: "slow" });
      const intro = `${kind === "gale" ? "A gale is" : "Big waves are"} forecast here ${inWords(bad.ah)}: at its peak, wind up to ${kmh(peakW)} and waves up to ${peakH.toFixed(1)} m. That can knock her flat, and each knockdown can break a part or lose her.`;
      return {
        kind,
        look: compassOf(-bad.wind_u, -bad.wind_v), // where it blows from
        text: intro,
        intro,
        choices,
      };
    }
  }
  // A night that could run the battery flat.
  if (fc && motors && st.boat.soc < nightLine(power) && power > 0.15 && order !== "auto" && h - asked.night >= 24 && h - lastCallH >= (lastCallKind === "push" || lastCallKind === "sprint" ? NIGHT_AFTER_PUSH_H : MIN_CALL_GAP_H)) {
    const dark = ahead.find((r) => r.ah > 0 && r.ah <= 12 && r.ghi < 5);
    if (dark) {
      asked.night = h;
      return {
        kind: "night",
        text: `${nightOpener(st.boat.soc, dark.ah)} At ${Math.round(power * 100)}% power it could be flat before morning, and then she can't call home.`,
        choices: [
          { label: "Ease off to 10%: slower, but lasts till sunrise", title: "The power goes back up in the morning, if the battery has the charge for it", act: () => {
            alsoCalled("eased off for the night");
            nightEase = { order, power, dark: h + dark.ah };
            return setOrder(order, EASE_POWER);
          } },
          { ...carryOn, label: "Keep the power up: faster, but may run flat overnight", act: () => void alsoCalled("kept the power up overnight") },
          // The third way out of a push (M5, D2): the autopilot sets the power by the battery, as it does for the ghost.
          { label: "Hand her back to the autopilot (same as the ghost)", title: "The autopilot sets the power by the battery, as it does for the ghost", act: () => (alsoCalled("handed her back to the autopilot for the night"), setOrder("auto")), esc: "auto" },
        ],
      };
    }
  }
  // Three days after the Stream call: what it bought, against the ghost on autopilot (Leo).
  if (streamCall && h - streamCall.h >= (streamCall.after ?? 72)) {
    const km = Math.round(st.lead_km);
    const was = Math.round(streamCall.lead);
    const where = Math.abs(km) < 1 ? "level with the ghost" : `${Math.abs(km).toLocaleString()} km ${km > 0 ? "ahead of" : "behind"} the ghost`;
    // One number, and no credit to the Stream for a later call's doing: fold the later calls in.
    const later = countedList(streamCall.later);
    const also = later.length ? ` You also ${later.length > 1 ? `${later.slice(0, -1).join(", ")} and ${later[later.length - 1]}` : later[0]}.` : "";
    const span = `${Math.round((streamCall.after ?? 72) / 24)} days`;
    const text = later.length ? `${streamCall.since ?? "Since the Stream"}: ${where} after ${span}.${also}` : streamCall.now ? `${streamCall.now}: she's now ${where}.` : `${streamCall.chose}: ${where} after ${span}.`;
    // White on the strip's glass, with the colour on the number only (Elena).
    const num = Math.abs(km) < 1 ? undefined : `${Math.abs(km).toLocaleString()} km`;
    whenAt(h, () => note(text, `Day ${st.day.toFixed(1)}`, km - was >= 0 ? TONE_COLOUR.good : TONE_COLOUR.warn, num));
    streamCall = null;
  }
  // The Gulf Stream: a river of warm water in the sea, running north-east at up to 4 knots.
  // The first real call of a crossing (Leo's first-five-minutes audit, F5; Maya's build plan):
  // asked once a voyage, the first time the boat is in it, whatever the order. Both answers
  // are ordinary orders the simulator sails in the real current; the ghost stays on auto.
  const cur = w ? Math.hypot(w.current_u, w.current_v) : 0;
  // Not in a challenge with a goal: there the Stream is neither a call nor a note (Elena, 13 Nov).
  if (w && cur >= 1 && !asked.stream && callAllowed("stream", !!m) && h - lastCallH >= MIN_CALL_GAP_H) {
    asked.stream = true;
    const toFinish = bearing([st.boat.lat, st.boat.lon], (game.boat?.course.target ?? [39.5, -13.5]) as [number, number]);
    // Wind against the current heaps the sea up into short steep waves: the Stream's real danger.
    const against = nowWind > 6 && (w.wind_u * w.current_u + w.wind_v * w.current_v) / (nowWind * cur) < -0.3;
    const knots = Math.round(cur * KT);
    const across = Math.round(toFinish) % 360;
    // One line (Elena): the card's options and their stakes carry the rest.
    return {
      kind: "stream",
      intro: `You're in the Gulf Stream, a warm current pushing ${towards(w.current_u, w.current_v)} at about ${knots} knots.`,
      look: compassOf(w.current_u, w.current_v), // down the Stream, the way it runs
      text: `The Gulf Stream: a ${knots}-knot river running ${towards(w.current_u, w.current_v)}.${against ? " Wind against it makes steep seas." : ""}`,
      choices: [
        {
          label: `Ride it ${towards(w.current_u, w.current_v)}: a free push, the longer way${against ? ", rough for now" : ""}`,
          gist: "Riding it",
          title: "Follow the planned route, which rides the current",
          order: { heading: "route", power },
          act: () => {
            streamCall = { h, chose: "Riding the Stream", lead: st.lead_km, later: [] };
            return setOrder("route");
          },
        },
        {
          label: `Cut straight across (${String(across).padStart(3, "0")}°): the short way, slower while you cross`,
          gist: "Cutting straight across",
          title: "Hold a straight course for the finish",
          order: { heading: across, power },
          act: () => {
            streamCall = { h, chose: "Cutting across the Stream", lead: st.lead_km, later: [] };
            return setOrder(Math.round(toFinish));
          },
        },
        { label: "Let the autopilot decide (same as the ghost)", title: "The autopilot's route allows for the current", act: () => setOrder("auto"), order: { heading: "auto" } },
      ],
    };
  }
  // The sprint for the line (helm/sprint.ts): from here the battery only has to last to the finish, so
  // how hard to push is a real call, asked for the last stretch and again for the last day. Not in a
  // challenge (its goal is its own), and not in the middle of a blow she is riding out.
  const stage = !m && !spell ? sprintDue(st.boat.km_to_finish, asked.sprint, st.boat.soc, motors) : null;
  if (stage && h - lastCallH >= SPRINT_GAP_H[stage]) {
    asked.sprint[stage] = true;
    if (stage === "day") asked.sprint.stretch = true; // the last day's card stands in for a stretch card never put
    const levels = sprintLevels(stage, order === "auto" ? 0 : power);
    if (levels.length) {
      const to = pushHeading(order);
      const words = sprintCard(stage, st.boat.km_to_finish, st.lead_km, st.ghost.outcome === "at_sea" ? "at_sea" : st.ghost.outcome === "arrived" ? "finished" : "out", levels, order === "auto" ? keepLabel(order) : `Keep ${Math.round(power * 100)}% power`, typeof order === "number");
      return {
        kind: "sprint",
        look: bearing([st.boat.lat, st.boat.lon], (game.boat?.course.target ?? [39.5, -13.5]) as [number, number]),
        text: words.text,
        choices: [
          ...levels.map((p, i): Choice => ({
            label: words.labels[i],
            title: words.title,
            order: { heading: to, power: p },
            act: () => {
              powerBeforePush ??= power;
              alsoCalled(`sprinted at ${Math.round(p * 100)}% power`);
              return setOrder(to, p);
            },
          })),
          { label: words.keep, title: "Carry on as you are", act: () => undefined, order: { heading: order, power }, esc: "keep" },
        ],
      };
    }
  }
  // Fishing waters round the Azores ahead (helm/islands.ts): asked before she is in them, with a way
  // round. Not when she is going by the islands on purpose, or already going round.
  if (!m && finishesOffLisbon() && mode === "hands_on" && !st.via_azores && !st.round_azores && h - asked.islands >= ISLANDS_AGAIN_H && h - lastCallH >= MIN_CALL_GAP_H) {
    const here: [number, number] = [st.boat.lat, st.boat.lon];
    const near = fishingAhead(here, typeof order === "number" ? order : ((game.boat?.course.target ?? [39.5, -13.5]) as [number, number]));
    if (near) {
      asked.islands = h;
      return {
        kind: "islands",
        look: bearing(here, near.at),
        text: islandsText(near, order === "auto"),
        choices: [
          { label: ISLANDS_ROUND, plain: "Go round the islands", gist: "Going round the islands", title: ISLANDS_ROUND_TITLE, act: () => goRoundIslands(st), order: { heading: "clear", power } },
          { label: keepLabel(order), title: ISLANDS_KEEP_TITLE, act: () => undefined, order: { heading: order, power }, esc: "keep" },
        ],
      };
    }
  }
  // Going by the Azores (helm/azores.ts): once a crossing, in mid-ocean, on the usual finish only. A real
  // order with a measured price; the finish itself is untouched. Not in a challenge (its start, goal and
  // stars are its own). And not on a first crossing (John, 24 Nov 2026: "Offer it, not on the first crossing"):
  // the default launch day is one where going by the islands loses the boat, so the offer waits until this
  // browser has a finished crossing to its name (helm/personalBest.ts).
  if (!m && finishesOffLisbon() && azoresDue(st.boat.lon, asked.azores, !!st.via_azores) && h - lastCallH >= MIN_CALL_GAP_H && finishedACrossing()) {
    asked.azores = true;
    return {
      kind: "azores",
      look: bearing([st.boat.lat, st.boat.lon], AZORES_OFF_PICO),
      text: azoresText(kmTo([st.boat.lat, st.boat.lon], AZORES_OFF_PICO)),
      choices: [
        { label: azoresYes(), gist: "Going by the Azores", title: azoresSmallPrint(), act: () => goByAzores(st) },
        { label: order === "auto" ? "Stay on the autopilot's route (same as the ghost)" : "Carry on as I am", title: "No land until Portugal, and no days lost", act: () => undefined, esc: "keep" },
      ],
    };
  }
  return null;
}

/** "Go round the islands": the autopilot takes her, on a route clear of the fishing waters (helm/islands.ts). */
async function goRoundIslands(st: Status): Promise<void> {
  try {
    const r = await game.order("clear", power);
    page.status = game.status;
    if (!r.accepted) {
      note("No link: she can't hear you.", `Day ${st.day.toFixed(1)}`, TONE_COLOUR.warn);
      return;
    }
    order = "auto"; // the simulator has her on the autopilot, its route now round the islands
    orderSeq++;
    handBackAsked = false; // as setOrder does
    if (powerBeforePush !== null) {
      power = powerAfter("auto", power, powerBeforePush);
      powerBeforePush = null;
      $<HTMLInputElement>("power").value = String(Math.round(power * 100));
    }
    showOrder();
    present();
    note(ISLANDS_NOTE, `Day ${st.day.toFixed(1)}`, TONE_COLOUR.info);
  } catch (e) {
    fail(e);
  }
}

/** "Go by the Azores": the autopilot takes her, with the islands on its route (helm/azores.ts). */
async function goByAzores(st: Status): Promise<void> {
  try {
    const r = await game.order("azores", power);
    page.status = game.status;
    if (!r.accepted) {
      note(r.too_far_east ? "Too far east to turn for the Azores now: she carries on." : "No link: she can't hear you.", `Day ${st.day.toFixed(1)}`, TONE_COLOUR.warn);
      return;
    }
    order = "auto"; // the simulator has her on the autopilot, its route now by the islands
    orderSeq++;
    handBackAsked = false; // as setOrder does
    // Back on the autopilot after a push: the panel's power goes back to what it was, as setOrder does.
    if (powerBeforePush !== null) {
      power = powerAfter("auto", power, powerBeforePush);
      powerBeforePush = null;
      $<HTMLInputElement>("power").value = String(Math.round(power * 100));
    }
    showOrder();
    present();
    const pace = st.boat.stw > 0.2 ? st.boat.stw * 86.4 : 75; // km a day
    note(azoresNote(Math.max(0, kmTo([st.boat.lat, st.boat.lon], AZORES_OFF_PICO) - 60) / pace), `Day ${st.day.toFixed(1)}`, TONE_COLOUR.info);
  } catch (e) {
    fail(e);
  }
}

let decisionSeq = 0;
/** The calls made when the clock stopped, for the results card. */
const calls: Call[] = [];
/** "Your call" cards put up this voyage: none, and the results don't tell you off for not calling. */
let cardsShown = 0;

/** Stop the clock and ask, when a decision is due. */
// ---------- the route check (#10, the fallback call) ----------
// When nothing has asked for a while (a random 3 to 5 voyage days, so calls don't land on a
// beat: Elena), a navigator's moment: the forecast's best line against yours over the next
// 4 days. Asked only when it's worth it: the forecast puts the best line ROUTE_GAIN_DAYS or more
// ahead of what you're doing now; otherwise the clock never stops and it looks again in a day.
const ROUTE_GAIN_DAYS = 0.25; // a quarter of a day on the ghost over the 4-day look
const ROUTE_MIN_TURN = 10; // degrees: smaller is not a different line
let lastCallH = -Infinity; // the first call of a voyage is never held back
let lastCallKind = ""; // the night call may follow a push sooner than the usual gap (helm/powerCall.ts)
/** The forecast gain (days) of the last push you said "stay" to: only a clearly better one asks again. */
let pushTurnedDown: number | null = null;
/** "The forecast favours the autopilot": asked once per spell of your own orders, then a note every 4 days (helm/powerCall.ts). */
/** The gamble card, turned down: not put again for two looks' worth of days (helm/routeCall.ts). */
let gambleDeclinedH = -Infinity;
let handBackAsked = false;
let handBackToldH = -Infinity;
let routeLookedH = -Infinity;
let callCount = 0;
/** Hours of quiet before the next route check: 72 to 120, fixed by the voyage and the call count. */
function quietGapH(): number {
  const x = Math.sin((callCount + 1) * 12.9898 + (game.boat?.seed ?? 0) * 0.017) * 43758.5453;
  return 72 + 48 * (x - Math.floor(x));
}
const fmtDeg = (d: number) => `${String(Math.round(d) % 360).padStart(3, "0")}°`;
function orderWords(o: Heading): string {
  return typeof o === "number" ? `your ${fmtDeg(o)}` : o === "auto" ? "the autopilot's line" : o === "route" ? "the planned route" : "straight at the finish";
}

/** The option that changes nothing, on a navigator's card. */
const keepLabel = (o: Heading): string => (o === "auto" ? "Stay on the autopilot (same as the ghost)" : `Keep ${orderWords(o)}`);

/** The first chase (Rosa, Elena, 12 Nov): in a crossing's first days, the first time the forecast's
 * best line beats the autopilot's by over half a day AND costs something, the route check asks
 * then and there instead of waiting out its quiet days. Once a voyage. */
let chaseAsked = false;
const CHASE_FROM_H = 12; // not on the start line: she sails a little first
const CHASE_UNTIL_H = 120; // looked for in the first 5 days only: each look pauses about a second
const CHASE_EVERY_H = 12;
const CHASE_GAIN_DAYS = 0.5;
const CHASE_SEAS_M = 4;
const CHASE_SOC = 0.25;

/** Look for a better line; true if the clock was stopped to look. */
function maybeRouteCheck(st: Status): boolean {
  // No link, no orders (#404): no route looks, chases or navigator's notes to act on either.
  if (mode !== "hands_on" || st.over || THEIRS || st.no_link || linkCut) return false;
  // A challenge with a goal has its own one big call (Sandy, #431, signed off as that): the route
  // check and the first chase stay out of it, and never start a look from a skip's stopped clock.
  if (!callAllowed("route", !!mission()) || !callAllowed("chase", !!mission())) return false;
  const h = st.day * 24;
  const quiet = h - Math.max(lastCallH, 0) >= quietGapH() && h - routeLookedH >= 24;
  const early = !chaseAsked && h >= CHASE_FROM_H && h < CHASE_UNTIL_H && h - lastCallH >= MIN_CALL_GAP_H && h - routeLookedH >= CHASE_EVERY_H;
  if (!quiet && !early) return false;
  routeLookedH = h;
  setLooking(true); // the simulator waits; the clock runs on (no "Paused" for a look)
  const seq = ++decisionSeq;
  setCallComing(false); // a card still on its way is for a moment this look replaces
  const resume = () => {
    if (seq === decisionSeq) setLooking(false);
  };
  /** The look ends in a card: now the clock pauses, the picture plays on to the look's moment, and it asks. */
  const askAt = (show: () => void) => {
    if (seq !== decisionSeq) return;
    setLooking(false);
    setRate(0, true);
    setCallComing(true);
    whenAt(h, () => {
      if (seq !== decisionSeq) return; // a later question has taken its place
      setCallComing(false);
      if (rate === 0 && !game.status?.over) show();
    });
  };
  (async () => {
    const b: BestHeading | null = await game.bestHeading().catch(() => null);
    if (!b || seq !== decisionSeq) return resume();
    const mine: { heading: Heading; power: number } = { heading: order, power };
    // The same look asks about power too (M5, D2): more of it, where there is battery to spend.
    const more = quiet ? pushOrders(order, order === "auto" ? 0 : power, st.boat.soc, !st.sailboat && st.power_w > 0) : [];
    // On the autopilot "your order" and "the autopilot" are one forecast sail, not two.
    const onAuto = order === "auto";
    const o = await game.outlook([{ heading: b.best, power }, mine, ...(onAuto ? [] : [{ heading: "auto" as Heading }]), ...more], LOOK_H).catch(() => null);
    if (!o || seq !== decisionSeq) return resume();
    const [best, now] = o.orders;
    const auto = onAuto ? now : o.orders[2];
    const pushed = o.orders.slice(onAuto ? 2 : 3);
    const turn = Math.abs(((b.best - b.heading + 540) % 360) - 180);
    const gainKm = best.lead_km - now.lead_km;
    const pace = o.hours > 0 ? (o.ghost.km / o.hours) * 24 : 0;
    const gainDays = pace > 1 ? gainKm / pace : 0;
    // A real decision needs a price on the better line (Elena): rougher seas, or a lower battery.
    const rougher = (best.hs_max ?? 0) - (now.hs_max ?? 0) >= 0.75;
    const drains = (now.soc_min ?? 1) - (best.soc_min ?? 1) >= 0.08;
    // A heading that runs into the fishing waters round the Azores is never offered (helm/islands.ts):
    // the playtest's "take the gamble: steer 118°" from north of the islands lost her three days later.
    const fishing = intoFishing([st.boat.lat, st.boat.lon], b.best);
    const better = !fishing && gainDays >= ROUTE_GAIN_DAYS && turn >= ROUTE_MIN_TURN;
    // The chase is weighed against the autopilot (what the ghost does), not your order.
    const autoDays = pace > 1 ? (best.lead_km - auto.lead_km) / pace : 0;
    // A price the player feels (Ines, Rosa): seas of 4 m or more and 0.75 m above the autopilot's,
    // or a battery low point under the night-call line (25%) and 8 points below the autopilot's.
    const chaseRougher = (best.hs_max ?? 0) >= CHASE_SEAS_M && (best.hs_max ?? 0) - (auto.hs_max ?? 0) >= 0.75;
    const chaseDrains = (best.soc_min ?? 1) < CHASE_SOC && (auto.soc_min ?? 1) - (best.soc_min ?? 1) >= 0.08;
    const chase = !fishing && early && autoDays > CHASE_GAIN_DAYS && turn >= ROUTE_MIN_TURN && (chaseRougher || chaseDrains);
    const ask = chase || (quiet && better && (rougher || drains));
    page.routeChecks.push({ day: st.day, best: b.best, gain: gainKm, turn, asked: ask });
    if (chase) {
      chaseAsked = true;
      lastCallH = h;
      lastCallKind = "chase";
      callCount++;
      page.decisions.push({ kind: "chase", day: st.day });
      // Relative words, not a compass point (Leo): "south-east" reads as "away from Portugal".
      const rad = Math.PI / 180;
      const side = Math.cos(b.best * rad) < Math.cos(b.heading * rad) ? "south" : "north";
      const deg = Math.max(5, Math.round(turn / 5) * 5);
      // "Stronger wind" only when the forecast's line really has more of it.
      const windier = (best.wind_max ?? 0) - (auto.wind_max ?? 0) >= 1;
      const d: Decision = {
        kind: "chase",
        text: windier ? `Stronger wind ${deg}° further ${side}. Chase it?` : `The forecast shows a faster line ${deg}° further ${side}. Take it?`,
        choices: [
          { label: `Bend ${deg}° ${side}`, title: `Steer ${fmtDeg(b.best)}; the route check looks again in a few days`, act: () => {
            // What it bought, told when the forecast's 4 days are up (Rosa): the truth, which can be less.
            streamCall = { h, chose: `Since you bent ${deg}° ${side}`, since: `Since you bent ${deg}° ${side}`, lead: st.lead_km, later: [], after: LOOK_H };
            return setOrder(b.best);
          }, order: { heading: b.best, power } },
          { label: order === "auto" ? "Keep your course (the autopilot's choice)" : "Back on the autopilot (same as the ghost)", title: "The autopilot steers, as it does for the ghost", act: () => setOrder("auto"), order: { heading: "auto" } },
        ],
      };
      const view: Outlook = { ...o, orders: [best, auto] };
      askAt(() => showDecision(d, view, [true, true]));
      return;
    }
    if (!quiet) return resume(); // an early look that found no chase: nothing to say
    // No route call: is more power a real trade? (helm/powerCall.ts)
    const offer = ask ? null : pickPush(now, pushed, pace);
    const push = offer && worthAskingAgain(offer.gainDays, pushTurnedDown) ? offer : null;
    if (push) {
      lastCallH = h;
      lastCallKind = "push";
      callCount++;
      page.decisions.push({ kind: "push", day: st.day });
      const words = pushCard(order, power, st.boat.soc, push.push);
      const to = { heading: pushHeading(order), power: push.push.power ?? power };
      const d: Decision = {
        kind: "push",
        text: words.text,
        choices: [
          { label: words.push, title: words.pushTitle, order: to, act: () => {
            // What it bought, told when the forecast's 4 days are up, as the chase does.
            pushTurnedDown = null;
            powerBeforePush ??= power;
            if (streamCall) alsoCalled(words.did);
            else streamCall = { h, chose: `Since you ${words.did}`, since: `Since you ${words.did}`, now: words.ago, lead: st.lead_km, later: [], after: LOOK_H };
            return setOrder(to.heading, to.power);
          } },
          { label: words.stay, title: "Carry on as you are", act: () => void (pushTurnedDown = push.gainDays), order: mine, esc: "keep" },
        ],
      };
      const view: Outlook = { ...o, orders: [push.push, now] };
      askAt(() => showDecision(d, view, [true, true]));
      return;
    }
    if (better && !ask && gainKm >= ROUTE_BIG_KM && h - gambleDeclinedH >= GAMBLE_AGAIN_H) {
      // A line the forecast puts far ahead, in no worse seas: the note says it is a gamble, with the
      // odds measured (routing-findings.md: forecast gains of 90 km or more paid 7 times in 8).
      // Asked as a card (helm/routeCall.ts): a note left the decision in the margin.
      lastCallH = h;
      lastCallKind = "gamble";
      callCount++;
      page.decisions.push({ kind: "gamble", day: st.day });
      const words = routeBigCard(fmtDeg(b.best), gainKm, keepLabel(order));
      const d: Decision = {
        kind: "gamble",
        text: words.text,
        choices: [
          { label: words.take, title: `Steer ${fmtDeg(b.best)}; the navigator looks again in a few days`, act: () => {
            // What it bought, told when the forecast's 4 days are up, as the chase does.
            if (streamCall) alsoCalled(`steered ${fmtDeg(b.best)}`);
            else streamCall = { h, chose: `Since you steered ${fmtDeg(b.best)}`, since: `Since you steered ${fmtDeg(b.best)}`, lead: st.lead_km, later: [], after: LOOK_H };
            return setOrder(b.best);
          }, order: { heading: b.best, power } },
          { label: words.keep, title: "Carry on as you are", act: () => void (gambleDeclinedH = h), order: mine, esc: "keep" },
        ],
      };
      const view: Outlook = { ...o, orders: [best, now] };
      askAt(() => showDecision(d, view, [true, true]));
      return;
    }
    // A smaller free line is no longer told (routing-findings.md): steered for days, lines the forecast
    // put under 90 km ahead lost on the median (34 km from day 15 on), as the autopilot re-routes all the time.
    if (!(better && !ask) && !ask && order !== "auto" && pace > 1 && (auto.lead_km - now.lead_km) / pace >= ROUTE_GAIN_DAYS) {
      // Steering yourself and the autopilot now looks better, at no price: a note, not a question.
      const km = auto.lead_km - now.lead_km;
      const say = handBackSay(handBackAsked, h, handBackToldH);
      if (say === "card") {
        // The first time in a spell of her own orders it is a question (helm/powerCall.ts): notes alone were sailed past.
        handBackToldH = h;
        lastCallH = h;
        lastCallKind = "handback";
        callCount++;
        page.decisions.push({ kind: "handback", day: st.day });
        const words = handBackCard(km, orderWords(order));
        const d: Decision = {
          kind: "handback",
          text: words.text,
          choices: [
            { label: words.back, title: "The autopilot steers, as it does for the ghost", act: () => setOrder("auto"), order: { heading: "auto" } },
            { label: words.keep, title: "Carry on as you are", act: () => undefined, order: mine, esc: "keep" },
          ],
        };
        const view: Outlook = { ...o, orders: [auto, now] };
        // Marked as asked only once the card is really up: a later question can take its place.
        askAt(() => (handBackAsked = true, showDecision(d, view, [true, true])));
        return;
      }
      if (say === "note") {
        handBackToldH = h;
        const text = handBackNote(km);
        whenAt(h, () => note(text, `Day ${st.day.toFixed(1)}`, TONE_COLOUR.info));
      }
    }
    if (!ask) return resume();
    lastCallH = h;
    lastCallKind = "route";
    callCount++;
    page.decisions.push({ kind: "route", day: st.day });
    const price = [rougher ? `rougher seas (waves to ${best.hs_max!.toFixed(1)} m, not ${now.hs_max!.toFixed(1)})` : "", drains ? `a lower battery (down to ${Math.round(best.soc_min! * 100)}%)` : ""].filter(Boolean).join(" and ");
    // The autopilot and the forecast's line agree (within 3 km): one option, not two (Elena).
    const same = pace > 1 && Math.abs(auto.lead_km - best.lead_km) / pace < 0.25;
    const d: Decision = {
      kind: "route",
      text: `The forecast says ${fmtDeg(b.best)} would gain on ${orderWords(order)} over the next 4 days, but through ${price}.`,
      choices: [
        { label: `Take ${fmtDeg(b.best)}${same ? " (about what the autopilot does)" : ""}`, title: "Hold this heading; check again in a couple of days", act: () => setOrder(b.best), order: { heading: b.best, power } },
        { label: order === "auto" ? "Stay on the autopilot (same as the ghost)" : `Keep ${orderWords(order)}`, title: "Carry on as you are", act: () => undefined, order: mine, esc: "keep" },
        { label: "Let the autopilot decide (same as the ghost)", title: "Back on the autopilot", act: () => setOrder("auto"), order: { heading: "auto" } },
      ],
    };
    const picks = order === "auto" || same ? [0, 1] : [0, 1, 2];
    d.choices = picks.map((k) => d.choices[k]);
    const view: Outlook = { ...o, orders: picks.map((k) => o.orders[k]) };
    askAt(() => showDecision(d, view, picks.map(() => true)));
  })();
  return true;
}

/** Whether a call is worth a card (Elena's rule): some option beats the autopilot by a quarter
 * of a day or more over the look, and pays for it (rougher seas or a lower battery). A free win
 * or a tie is a note, not a question. Returns the note's words when it isn't worth asking. */
function notWorthAsking(d: Decision, o: Outlook, has: boolean[]): string | null {
  const auto = d.choices.findIndex((c) => c.order?.heading === "auto");
  if (auto < 0 || !has[auto]) return null;
  const pace = o.hours > 0 ? (o.ghost.km / o.hours) * 24 : 0;
  if (pace <= 1) return null;
  const base = o.orders[auto];
  let free: { i: number; days: number } | null = null;
  for (const [i, p] of o.orders.entries()) {
    if (i === auto || !has[i]) continue;
    const days = (p.lead_km - base.lead_km) / pace;
    if (days < 0.25) continue;
    const priced = (p.hs_max ?? 0) - (base.hs_max ?? 0) >= 0.5 || (base.soc_min ?? 1) - (p.soc_min ?? 1) >= 0.08;
    if (priced) return null; // a real trade: ask
    if (!free || days > free.days) free = { i, days };
  }
  // Leo's words: km, as in the strip's cell; "forecast" kept so it isn't read as a promise.
  const days = Math.round(o.hours / 24);
  const intro = d.intro ?? d.text;
  if (free) {
    const km = Math.round((o.orders[free.i].lead_km - base.lead_km) / 5) * 5;
    const gist = d.choices[free.i].gist ?? d.choices[free.i].label.split(":")[0];
    return `${intro} ${gist} looks about ${km} km better than the autopilot's line over the next ${days} days, in no rougher seas (forecast). Want to? Open Orders.`;
  }
  return `${intro} The forecast shows no better way through than the autopilot's, so she carries on.`;
}

/** A challenge's big call is due now (its day has come and it hasn't been asked). */
function callDue(): boolean {
  const m = mission();
  const st = page.status;
  return !!(m && st && m.goal.call_day != null && !asked.mission && CALLS[m.id] && st.day >= m.goal.call_day);
}
/** force: ask even with the clock stopped (a challenge's skip must not jump past its big call). */
function maybeDecide(force = false): boolean {
  const st = game.status;
  if (SPECTATE || !st || (rate === 0 && !force)) return false; // no calls to make in a recorded voyage or a race
  const d = decisionDue(st, lastForecast);
  if (!d) return maybeRouteCheck(st);
  const callBefore = lastCallH;
  const kindBefore = lastCallKind;
  lastCallH = st.day * 24;
  lastCallKind = d.kind;
  callCount++;
  // The Stream may come out as only a note (Elena's rule), so it looks first with the clock
  // running and pauses only for a card; a storm always asks, so it pauses now.
  const stream = d.kind === "stream";
  if (stream) {
    setLooking(true);
    setCallComing(false);
  } else {
    setRate(0, true);
    setCallComing(true);
  }
  page.decisions.push({ kind: d.kind, day: st.day });
  // See it coming (Rosa): over the last half day before the call the picture slows to an hour
  // a second and the camera turns toward the problem, so the pause lands on a picture of it.
  foresee = { from: st.day * 24 - 12, h: st.day * 24, look: d.look ?? null };
  // Asked once the picture gets there, so the question and the view agree. The clock cannot
  // carry on before then (callComing); a later question replaces it.
  const seq = ++decisionSeq;
  // Each option's stake against the ghost in 2 days, from the forecast as issued (never the
  // truth), while the picture catches up. An older simulator, or a failure: no stakes.
  const orders = d.choices.map((c) => c.order);
  const stakes: Promise<Outlook | null> = orders.some(Boolean)
    ? game.outlook(orders.map((o) => o ?? { heading: "auto" }), LOOK_H).catch(() => null)
    : Promise.resolve(null);
  const has = orders.map((x) => !!x);
  const h = st.day * 24;
  if (stream) {
    void stakes.then((o) => {
      if (seq !== decisionSeq) return;
      setLooking(false);
      // The Stream asks only when there's something to weigh (Elena, 12 Nov); otherwise a
      // note, and the clock never stopped.
      const quiet = o ? notWorthAsking(d, o, has) : null;
      if (quiet) {
        lastCallH = callBefore; // no call was made: the cadence guard doesn't count it
        lastCallKind = kindBefore;
        page.decisions.at(-1)!.asked = false;
        whenAt(h, () => note(quiet, `Day ${st.day.toFixed(1)}`, TONE_COLOUR.info));
        return;
      }
      setRate(0, true);
      setCallComing(true);
      whenAt(h, () => {
        if (seq !== decisionSeq) return;
        setCallComing(false);
        if (rate === 0 && !game.status?.over) showDecision(d, o, has);
      });
    });
    return true;
  }
  whenAt(h, async () => {
    const o = await stakes;
    if (seq !== decisionSeq) return;
    setCallComing(false);
    if (rate !== 0 || game.status?.over) return;
    if (o && (d.kind === "gale" || d.kind === "waves")) {
      // Turning away only when it is calmer (helm/stormCall.ts); with nothing left to weigh, a note.
      const keep = stormKeep(d.choices.map((c, i) => ({ kind: c.storm ?? (i === 0 ? "hold" : "dodge"), hs: has[i] ? (o.orders[i]?.hs_max ?? null) : null, knock: has[i] ? (o.orders[i]?.knockdowns ?? null) : null, soc: has[i] ? (o.orders[i]?.soc_min ?? null) : null })));
      if (keep.filter(Boolean).length < 2) {
        lastCallH = callBefore; // no card: the cadence guard doesn't count it
        lastCallKind = kindBefore;
        page.decisions.at(-1)!.asked = false;
        void d.choices[0].act(); // she holds course: the "it has passed" note still follows
        note(stormNote(d.intro ?? d.text), `Day ${st.day.toFixed(1)}`, TONE_COLOUR.warn);
        setRate(lastRate);
        return;
      }
      const at = (i: number) => keep[i];
      return showDecision({ ...d, choices: d.choices.filter((_, i) => at(i)) }, { ...o, orders: o.orders.filter((_, i) => at(i)) }, has.filter((_, i) => at(i)));
    }
    if (!o && (d.kind === "gale" || d.kind === "waves")) {
      // No forecast to pick the safer way round by: the south-east one only, as the card always had.
      const second = d.choices.findIndex((c, i) => c.storm === "dodge" && d.choices.slice(0, i).some((x) => x.storm === "dodge"));
      return showDecision({ ...d, choices: d.choices.filter((_, i) => i !== second) }, o, has.filter((_, i) => i !== second));
    }
    showDecision(d, o, has);
  });
  return true;
}

/** How far ahead the stakes look: 4 days. A 10-day look took about 4 s in Pyodide, past
 * Maya's 2 s budget; 4 days took about 1.6 s. Stakes beyond 2 days, because a 2-day gain
 * can turn into days lost at the finish (gameplay/router-north-bias.md). */
const LOOK_H = 96;
/** The gap change against the ghost, in km like the strip's "vs the ghost" cell (Leo, 12 Nov:
 * one unit on the card, the toasts and the strip). Under a quarter of a day at the ghost's
 * pace is "about the same". */
function timeChange(km: number, kmPerDay: number): string {
  const d = kmPerDay > 1 ? km / kmPerDay : 0;
  if (Math.abs(d) < 0.25) return "about the same against the ghost";
  const n = Math.max(5, Math.round(Math.abs(km) / 5) * 5);
  return km > 0 ? `about ${n} km gained on the ghost` : `about ${n} km lost to the ghost`;
}
/** Its cost beside it, where the options differ: the roughest sea, the lowest battery. */
function costWords(p: Preview, all: Preview[], waves = false, meaning = false): string {
  const out: string[] = [];
  const hs = all.map((x) => x.hs_max ?? 0);
  // On a storm card the waves are the risk being weighed, so they always show (Sam).
  // `meaning`: on the line that pays, say what the price means (Rosa, Ines). In the simulator
  // a knockdown gets likelier with bigger waves, and under 15% the motors stop to keep the
  // electronics and the radio going (autonomy/safemode.py hold_below_soc).
  if (p.hs_max != null && (waves || Math.max(...hs) - Math.min(...hs) >= 0.5))
    // The worst along this option's own way over the next 4 days, not the peak at her spot that the card's
    // text gives (side by side, "up to 5.3 m" over "to 6.1 m" read as a contradiction: Elena).
    // On a storm card the count comes first where the simulator gives one: it is what the options differ by.
    out.push(waves && p.knockdowns != null && all.some((x) => (x.knockdowns ?? 0) > 0) ? `${knockWords(p.knockdowns)} · worst waves ${p.hs_max.toFixed(1)} m` : `worst waves ${p.hs_max.toFixed(1)} m${meaning && p.hs_max >= CHASE_SEAS_M ? ": a knockdown is likelier" : ""}`);
  const soc = all.map((x) => x.soc_min ?? 1);
  if (p.soc_min != null && Math.max(...soc) - Math.min(...soc) >= 0.08)
    // Under 15% the motors stop, so "down to 0%" read as a bug (Rosa's feel write-up; Elena's words, 14 Nov).
    out.push(p.soc_min < MOTORS_STOP_SOC
      ? `battery down to 15%, where her motors stop to save power for the radio${meaning ? ", so a cloudy spell could leave her drifting" : ""}`
      : `battery down to ${Math.round(p.soc_min * 100)}%${meaning && p.soc_min < CHASE_SOC ? ": near the 15% where her motors stop to save the radio, so a cloudy spell could leave her drifting" : ""}`);
  return out.length ? ` · ${out.join(" · ")}` : "";
}

/** The option Esc picks on the open call (helm/escChoice.ts). */
let escOption: { index: number; why: EscWhy } = { index: -1, why: "first" };
/** The open call's map, redrawn when an option is hovered or focused (-1: none). */
let drawDecisionMap: ((lit: number) => void) | null = null;

function showDecision(d: Decision, o: Outlook | null = null, has: boolean[] = []): void {
  $("decidetext").textContent = d.text;
  // A first crossing's first decision says what a decision is, on the card itself (helm/guide.ts).
  if (guided) endGoal?.();
  // The words go in the tips' place at the top left, clear of the card: on the card they pushed its
  // second option off a laptop's screen.
  // A decision that replaces the first one before it is answered keeps the tip.
  const helped = guided && (!wasSeen("call") || tipUp === "call");
  if (helped && tipUp !== "call") showTip("call");
  else if (!helped && tipUp) hideTip();
  const box = $("decidebtns");
  box.replaceChildren();
  // The card is a map first (Rosa's cards, Elena's plan note 1): each option's forecast line in
  // its own colour, and the ghost's, faint and dashed. No map without the lines.
  page.outlook = o;
  const lines: (Line | null)[] = d.choices.map((_, i) => (o && has[i] ? (o.orders[i]?.track ?? null) : null));
  const st = game.status;
  const map = $<HTMLCanvasElement>("decidemap");
  const withMap = !!st && lines.some((l) => l && l.length > 1);
  // The sprint's options all sail the same route, so its map would be one line three times: the card
  // keeps its place on the right but shows no map, which also lets three options fit a short window.
  const mapless = d.kind === "sprint";
  map.hidden = !withMap || mapless;
  $("decide").classList.toggle("withmap", withMap);
  // The map's key, in the card's own words (Ines): the band is named only when there is one.
  const fast = !!o?.current?.u.some((u, k) => Math.hypot(u, o.current!.v[k]) >= 1);
  const band = fast ? ` Grey band: ${d.kind === "stream" ? "the Stream" : "a strong current"} (forecast).` : "";
  // Esc's option is worked out from what the options do, and the foot names it by number (#654).
  escOption = escPick(d.choices.map((c) => ({ auto: c.esc === "auto" || c.order?.heading === "auto", keep: c.esc === "keep" })));
  $("decidefoot").textContent = `Time is paused until you choose.${withMap && !mapless ? ` Dashed: the ghost.${band}` : ""} ${escFoot(d.choices.length, escOption)}`;
  drawDecisionMap = withMap && !mapless
    ? (lit) => drawCallMap(map, chartLand, [st!.boat.lat, st!.boat.lon], lines, o?.ghost.track ?? null, lit, o?.current ?? null)
    : null;
  for (const [i, c] of d.choices.entries()) {
    const b = document.createElement("button");
    b.title = c.title;
    const key = document.createElement("kbd");
    key.textContent = String(i + 1);
    // Beside its forecast tag a label carries no claims (c.plain); without one, the full label.
    b.append(key, o && has[i] && c.plain ? c.plain : c.label);
    if (withMap && !mapless && lines[i]) b.style.setProperty("--opt", OPTION_COLOURS[i % OPTION_COLOURS.length]);
    const p = o && has[i] ? o.orders[i] : null;
    if (p) {
      const k = document.createElement("span");
      k.className = "stake";
      const days = Math.round(o!.hours / 24);
      const shown = o!.orders.filter((_, j) => has[j]);
      // The options against each other, worded as a forecast so it can honestly be wrong (helm/stakes.ts).
      const pace = o!.hours > 0 ? (o!.ghost.km / o!.hours) * 24 : 0;
      const live = d.choices.map((x, j) => ({ x, j })).filter(({ j }) => o && has[j] && o.orders[j]);
      const base = live[baseOption(live.map(({ x }) => ({ keep: x.esc === "keep", auto: x.esc === "auto" || x.order?.heading === "auto" })))].j;
      // The sprint's options differ by when she crosses the line, not by km made (helm/sprint.ts).
      // Its own look's length: the ghost's ends when the ghost finishes.
      if (d.kind === "sprint" && st) k.textContent = sprintStake(p, st.boat.km_to_finish, Math.max(1, Math.round(p.hours / 24)));
      else k.textContent = `Forecast, next ${days} days: ${live.length > 1 ? stakeWords(o!.orders.map((x) => x?.km ?? 0), base, i, pace) : timeChange(p.lead_km - o!.lead_now_km, pace)}${costWords(p, shown, d.kind === "gale" || d.kind === "waves", (d.kind === "chase" || d.kind === "push") && i === 0)}${p.outcome !== "at_sea" ? ` (${p.outcome.replace(/_/g, " ")})` : ""}`;
      b.append(k);
    }
    const lightUp = (on: boolean) => drawDecisionMap?.(on ? i : -1);
    b.addEventListener("mouseenter", () => lightUp(true));
    b.addEventListener("mouseleave", () => lightUp(false));
    b.addEventListener("focus", () => lightUp(true));
    b.addEventListener("blur", () => lightUp(false));
    b.addEventListener("click", async () => {
      $("decide").hidden = true;
      if (tipUp === "call") hideTip();
      page.outlook = null;
      drawDecisionMap = null;
      // For the results card's "your calls": what was chosen, and the lead on the ghost then.
      const ghost = c.order?.heading === "auto" || /same as the ghost/i.test(`${c.label} ${c.plain ?? ""}`);
      if (game.status) calls.push({ day: game.status.day, chose: callName(c.label), lead: game.status.lead_km, ghost });
      // The clock runs on at once (Rosa, responsiveness, 14 Nov): the choice's order is already first in the
      // simulator's queue, ahead of the next run, so waiting for its answer only held the picture a frame.
      const acted = c.act();
      setRate(lastRate);
      await acted;
      if (helped) window.setTimeout(() => showTip("steer"), 1500); // the first decision is made: now, how to steer
      else if (!soundAsked) window.setTimeout(askSound, 4000); // after the first call, once the clock is running again
    });
    box.append(b);
  }
  $("decide").hidden = false;
  cardsShown++;
  showClock();
  // On the right, it sits 12 px under the chart, whatever the chart's size (Ines).
  const chartBox = document.getElementById("mapbox")?.getBoundingClientRect();
  $("decide").style.top = withMap && chartBox && chartBox.height > 0 ? `${Math.round(chartBox.bottom + 12)}px` : "";
  foresee = null;
  drawDecisionMap?.(-1);
  // With a map on the card, the 5-day strip stays shut: together they buried the boat (Elena).
  if (!withMap) {
    $("fcbox").classList.add("lit");
    hud.forecast(true, true);
  }
}

/** 1, 2, 3 pick a call's options; Esc takes the autopilot's, or failing that the one that changes nothing (the card's foot says which). */
function decisionKey(e: KeyboardEvent): boolean {
  if ($("decide").hidden) return false;
  const btns = Array.from($("decidebtns").querySelectorAll("button"));
  const n = /^Digit([1-9])$/.exec(e.code)?.[1] ?? /^Numpad([1-9])$/.exec(e.code)?.[1];
  if (n && btns[Number(n) - 1]) {
    btns[Number(n) - 1].click();
    return true;
  }
  if (e.key === "Escape") {
    btns[escOption.index]?.click();
    return true;
  }
  return false;
}

/** Things to say once the picture reaches a voyage hour: the simulator runs ahead of it. */
const due: { h: number; fn: () => void }[] = [];
function whenAt(h: number, fn: () => void): void {
  h = Math.min(h, shownTo); // the track's last row can fall short of the status hour
  if (hour >= h - 1e-6) fn();
  else due.push({ h, fn });
}
function runDue(): void {
  for (let i = 0; i < due.length; ) {
    if (hour >= due[i].h - 1e-6) due.splice(i, 1)[0].fn();
    else i++;
  }
}

async function refreshForecast(): Promise<void> {
  if (page.status?.over) return;
  // The rows came with the last run when they were made at the simulator's hour now (speed, 14 Nov).
  const fresh = game.forecastRows && Math.abs(game.forecastH - (game.status?.day ?? -1) * 24) < 1e-6;
  lastForecast = fresh ? game.forecastRows! : await game.forecast();
  drawForecast($<HTMLCanvasElement>("fc"), lastForecast, startMs);
}

/** A challenge's stars on the result card, with why, and what really happened. */
function drawStars(c: Card & { stars?: Stars; ghost_stars?: Stars }): void {
  const m = mission();
  const box = $("r-stars");
  box.hidden = !m || !c.stars;
  // A challenge: the stars tell its story (whether she came through, not who won), and it has its own day.
  const ch = !!m && !!c.stars;
  if (ch) $("r-story").textContent = "";
  if (!m || !c.stars) return;
  const t = starsText(c.stars, m.goal, c.ghost_stars);
  box.querySelector(".s-stars")!.textContent = t.stars;
  box.querySelector(".s-stars")!.setAttribute("aria-label", `${c.stars.stars} of 3 stars`);
  box.querySelector(".s-none")!.textContent = t.none;
  box.querySelector(".s-why")!.textContent = t.why;
  box.querySelector(".s-ghost")!.textContent = t.ghost;
  const real = box.querySelector<HTMLElement>(".s-real")!;
  real.hidden = !m.goal.debrief;
  if (m.goal.debrief) {
    real.querySelector(".s-text")!.textContent = m.goal.debrief.text;
    real.querySelector("a")!.href = m.goal.debrief.url;
  }
}

/** A watched voyage's ending: what became of her, the days and the distance, and her track. No race, so no verdict. */
// "Look around" (R5: the old Watch a voyage had it): the ending card steps aside so she can be seen where she ended, with one way back to it.
function lookAround(on: boolean): void {
  if (!WATCH || !page.card) return;
  $("result").hidden = on;
  document.body.classList.toggle("results", !on);
  $("r-back").hidden = !on;
  (on ? $("r-back") : $("r-look")).focus();
}
$("r-look").addEventListener("click", () => lookAround(true));
$("r-back").addEventListener("click", () => lookAround(false));

// The watched voyage's postcard (R5: the old Watch a voyage had it): the view now, the ending's map, and how it ended. Saved on the player's own device.
$("r-postcard").addEventListener("click", () => {
  const r = game.boat;
  if (!WATCH || !r) return;
  const launched = new Date(utc(r.start)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const map = $<HTMLCanvasElement>("r-map");
  const card = drawPostcard(renderer.domElement, map.hidden ? null : map, { boat: page.watch?.name ?? "The boat", launched, outcome: outcomeLine(r), guess: "", finished: r.outcome === "arrived" });
  savePng(card, `postcard_${(page.watch?.name ?? "boat").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}_${r.start.slice(0, 10)}.png`);
});

async function watchFinish(): Promise<void> {
  const c = await game.result(); // the whole voyage is game.boat now
  clearTimeout(soundAskTimer);
  soundAsked = true;
  $("soundask").hidden = true;
  document.body.classList.remove("asking-sound");
  chartDirty = true;
  await new Promise((ok) => setTimeout(ok, 2000)); // a quiet beat on her last moment
  page.card = c;
  const r = game.boat!;
  const launched = new Date(utc(r.start)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  $("r-head").textContent = outcomeLine(r);
  $("r-story").textContent = `${page.watch?.name ?? "The boat"}, launched ${launched}, with the autopilot steering all the way.`;
  const radius = r.course.target_radius_m / 1000;
  const way = r.lat.length ? Math.max(kmTo([r.lat[0] as number, r.lon[0] as number], r.course.target) - radius, 0) : 0;
  const left = game.status?.boat.km_to_finish ?? way;
  const nums = numbers(c, r.outcome === "arrived" ? way : way - left, way, 0)
    .slice(0, 2) // days at sea, km of the way: there's no ghost to stand against
    .map((n, k) => (k === 0 ? { ...n, value: String(Math.round(r.days)) } : n)); // the headline's figure (whole days), not a second one
  $("r-next").replaceChildren();
  hud.orders(false); // the compass drawer would sit half under the card
  // Save postcard as the old Watch a voyage ended: the picture on screen, the map and what happened.
  openResults("watch", { sailHref: sailLink(location.search, r.start), day: r.start, raceId: "kayak", canLook: true }, nums, { lines: watchHighlights(r) });
}

/** The card's big numbers ("58 days at sea"), at most three. */
type Big = { value: string; unit: string; label: string };
/**
 * One function opens the results card for every mode (M3): the numbers, the parts a mode has something to
 * put in (the rest left out), the ways on, then the card itself. The headline and story are set before.
 */
function openResults(mode: EndMode, ctx: Omit<WayCtx, "search">, nums: Big[] | null, opt: { calls?: boolean; lines?: string[]; settle?: boolean } = {}): void {
  $("result").querySelector<HTMLElement>(".rc-mid")!.hidden = !nums; // practice has no ocean chart
  $("r-nums").replaceChildren(
    ...(nums ?? []).slice(0, 3).map((n) => {
      const d = document.createElement("div");
      d.className = "n";
      const b = document.createElement("b");
      b.textContent = n.value;
      if (n.unit) b.append(Object.assign(document.createElement("small"), { textContent: n.unit }));
      d.append(b, Object.assign(document.createElement("span"), { textContent: n.label }));
      return d;
    }),
  );
  // The crossing and a challenge have their details and the weather caveat; a watch, a race and practice have none.
  const own = mode === "crossing" || mode === "challenge";
  $("r-details").hidden = !own;
  $("r-info").hidden = !own;
  if (!own) $("r-caveat").hidden = true;
  if (!own) $("r-stars").hidden = true;
  // The highlights: your calls on a crossing you steered; what happened on a watched voyage or a race (E4).
  const lines = opt.calls ? null : (opt.lines ?? []).slice(0, 3);
  $("r-calls").querySelector(".rc-h")!.textContent = lines ? HIGHLIGHT_WORDS.title : "Your calls";
  if (lines) $("r-calllist").replaceChildren(...lines.map((t) => Object.assign(document.createElement("li"), { textContent: t })));
  $("r-calls").hidden = !opt.calls && !lines?.length;
  if (nums) drawResultMap();
  showWays(mode, ctx);
  document.body.classList.add("results");
  $("result").hidden = false;
  if (opt.settle !== false) sound.settle(); // a soft knock, and the sea drops to half under the card
  $($("again").hidden ? "r-course" : "again").focus({ preventScroll: true });
}

/** The card's buttons and links by what they do (helm/ending.ts). */
const WAY_EL: Record<WayId, string> = { course: "r-course", atlantic: "r-atlantic", again: "again", follow: "r-follow", sail: "r-sail", boat: "r-boat", race: "r-race", board: "r-board", day: "r-day", postcard: "r-postcard", look: "r-look", watch: "r-watch" };
/** The boat sailed, as the race knows her: our kayak, a Randolph model, the player's own design; null for one the race can't run. */
function myRaceId(): string | null {
  const b = loadMyBoat();
  if (!b) return "kayak";
  if (b.kind !== "yard") return null;
  return b.hash ? "mine" : ["kayak", "reve1", "revc", "revb"].includes(b.base) ? b.base : null;
}
/** The ways on from this ending, the same ones in the same order on every card (M3): buttons first, the quiet links under them. */
function showWays(mode: EndMode, ctx: Omit<WayCtx, "search">): void {
  const w = waysOn(mode, { search: location.search, ...ctx });
  for (const id of Object.values(WAY_EL)) $(id).hidden = true;
  const place = (row: HTMLElement, ways: typeof w.main, button: boolean) => {
    for (const x of ways) {
      const el = $(WAY_EL[x.id]);
      el.textContent = x.label; // a player's own name for a design can be in it: text only
      if (x.href && el instanceof HTMLAnchorElement) el.href = x.href;
      el.classList.toggle("btn", button && el instanceof HTMLAnchorElement);
      el.hidden = false;
      row.append(el);
    }
  };
  place($("r-btns"), w.main, true);
  place($("r-links"), w.quiet, false);
}

/** The race's results and its boats' names in the race's own order (A, B), kept when the player follows the other boat on. */
let raceKept: { card: Card & { race: RaceCard }; names: [string, string] } | null = null;

let boatGone = false;
/** Your boat is hidden or shown with her wake and foam: a boat that was lost is not drawn sailing on (Elena). */
function boatDrawn(on: boolean): void {
  boatGone = !on; // hideStandIn, each frame, shows or hides her with her wake and foam
}

/**
 * "Follow <the other boat> to the end": your boat's race is over, hers isn't. She takes your boat's place on
 * the screen (the camera, the strip, the track that sets how far the picture runs) and the clock runs on
 * at the speed you had, to her last row, where the full results come up.
 */
function followRival(): void {
  if (!raceKept || !game.boat || !game.ghost || !page.race) return;
  [game.boat, game.ghost] = [game.ghost, game.boat];
  swapSides(page.status, shown); // usually the one object: swapped once, not twice
  page.race = { names: [page.race.names[1], page.race.names[0]], bases: [page.race.bases[1], page.race.bases[0]], launch: page.race.launch };
  page.followed = true;
  raceLook(page.race.names);
  // The race is down to one boat: the lead cell goes (there is nobody left to lead).
  document.body.classList.add("followed");
  useBoat(page.race.bases[0]);
  boatDrawn(true);
  rival.set(null); // built again as the boat left behind (drawn only while her own track runs)
  $("result").hidden = true;
  document.body.classList.remove("results");
  page.card = null;
  shownTo = lastHour(game.boat);
  finishing = true;
  chartDirty = true;
  showStatus();
  setRate(rateAtEnd > 0 ? rateAtEnd : REAL_TIME);
}

/** "Race all 6 launch days" (from the old race page): the same two boats from every launch day, kept for this race. */
let season: { rows: SeasonRun[]; verdict: SeasonVerdict | null; running: boolean } | null = null;
/** The season part of a race's results card: a button, then each launch day as it is sailed, then the verdict in plain words. */
function seasonOffer(names: [string, string]): void {
  const part = Object.assign(document.createElement("div"), { id: "r-season" });
  $("r-next").append(part);
  const draw = () => {
    part.replaceChildren();
    if (!season) {
      const go = Object.assign(document.createElement("button"), { id: "r-seasonbtn", textContent: "Race all 6 launch days" });
      go.title = "Both boats sail from every launch day, 1 April to 15 June 2020, with the same dice for breakdowns.";
      go.addEventListener("click", () => void runSeason(draw));
      part.append(go, Object.assign(document.createElement("p"), { className: "muted", textContent: "One race is one roll of the dice; six launch days show which boat is better. Takes a few minutes." }));
      return;
    }
    const t = document.createElement("table");
    const tr = (cells: string[], th = false) => {
      const r = document.createElement("tr");
      for (const c of cells) r.append(Object.assign(document.createElement(th ? "th" : "td"), { textContent: c })); // a player's own name for a design: text only
      t.append(r);
    };
    const short = (n: string) => n.replace(/\s*\(our model\)$/, "");
    tr(["Launch day", short(names[0]), short(names[1])], true);
    const day = (iso: string) => new Date(utc(iso)).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
    for (const r of season.rows) tr([day(r.a.start), seasonCell(r.a), seasonCell(r.b)]);
    part.append(t);
    const p = (text: string, muted = false) => part.append(Object.assign(document.createElement("p"), { className: muted ? "muted" : "", textContent: text }));
    if (season.verdict) for (const line of seasonWords(season.verdict, names)) p(line);
    else if (season.running) p(`Racing launch day ${season.rows.length + 1} of ${RACE_DAYS.length}, both boats to the end...`, true);
    else p("The season stopped before the end.", true);
  };
  draw();
}
async function runSeason(draw: () => void): Promise<void> {
  if (season) return;
  season = { rows: [], verdict: null, running: true };
  draw();
  try {
    for (let i = 0; i < RACE_DAYS.length; i++) {
      season.rows.push(await game.raceSeasonLaunch<SeasonRun>(i));
      draw();
    }
    season.verdict = await game.raceSeasonVerdict<SeasonVerdict>();
  } catch (e) {
    console.warn("season", e);
  }
  season.running = false;
  (page as unknown as { season: unknown }).season = season.verdict ? { rows: season.rows.length, finished: season.verdict.finished } : null;
  draw();
}

/** A race's ending: who finished first, in the boats' own names; each boat's days; both tracks. */
async function raceFinish(): Promise<void> {
  const c = raceKept?.card ?? ((await game.result()) as Card & { race: RaceCard });
  clearTimeout(soundAskTimer);
  soundAsked = true;
  $("soundask").hidden = true;
  document.body.classList.remove("asking-sound");
  chartDirty = true;
  await new Promise((ok) => setTimeout(ok, 2000));
  page.card = c;
  // The names in the race's own order (A, B), whichever boat the picture has followed.
  const names: [string, string] = raceKept?.names ?? page.race?.names ?? [c.race.boats[0].name, c.race.boats[1].name];
  const followed = !!raceKept;
  raceKept = { card: c, names };
  // The headline keeps the full names: a Randolph boat is always "(our model)" there (John, B2). The small labels under it are short.
  const short = (n: string) => n.replace(/\s*\(our model\)$/, "");
  // Your boat's race ended first and the other sails on: stop here and say so, and offer to follow her to the end (Elena).
  const more = !followed && !!game.boat && !!game.ghost && lastHour(game.ghost) > lastHour(game.boat) + 1;
  $("r-head").textContent = raceHeadline(c.race, names, more ? 0 : undefined);
  // A boat that was lost is not drawn sailing on behind the card.
  boatDrawn(!raceGone(c.race.boats[followed ? 1 : 0]));
  const launched = new Date(utc(c.race.launch)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  $("r-story").textContent = more
    ? `${names[1]} is still sailing. Both boats launched on ${launched} into the same weather.` // her first mention on this card: the full name (B2)
    : `${names[0]} against ${names[1]}, both launched on ${launched} into the same weather, with the same dice for breakdowns. One race is one roll of the dice.`;
  const nums = c.race.boats.slice(0, more ? 1 : 2).map((x, k) => ({ value: x.days.toFixed(1), unit: "days", label: raceLabel(x, short(names[k])) }));
  $("r-next").replaceChildren();
  if (!more) seasonOffer(names);
  // "Follow her to the end" when she is still sailing; "Change the boats" goes back to the Set sail card with the autopilot and this other boat picked.
  // What happened (E4): the lead, what broke, the knockdowns or the roughest sea, from both boats' own logs.
  const [ra, rb] = followed ? [game.ghost, game.boat] : [game.boat, game.ghost]; // the race's own order (A, B)
  const lines = ra && rb ? raceHighlights(ra, rb, [short(names[0]), short(names[1])], ra.course.target as [number, number]) : [];
  openResults("race", { rival: (params.get("race") ?? "").split(",")[1] ?? "", followName: more ? short(names[1]) : undefined }, nums, { lines });
}

async function finish(): Promise<void> {
  if (SPECTATE) setLookUp(false);
  if (WATCH) return watchFinish();
  if (RACE) return raceFinish();
  const c = await game.result();
  // The sound ask doesn't land on the results.
  clearTimeout(soundAskTimer);
  soundAsked = true;
  $("soundask").hidden = true;
  document.body.classList.remove("asking-sound");
  chartDirty = true;
  hud.orders(false);
  // Over the line off Lisbon: first the arrival itself, then the results (the finish scene, #329).
  // Any other ending gets a quiet beat on the boat's last moment before the card (Leo's plan).
  if (c.boat.outcome === "arrived" && finishesOffLisbon() && !THEIRS) {
    await arrivalScene(c);
    await landingScene();
  }
  else if (!THEIRS) await new Promise((ok) => setTimeout(ok, 2000));
  page.card = c;
  const me = c.boat;
  const gh = c.ghost;
  // Under the race rules a voyage starts at the western line, about 500 km out (Sam).
  const started = { me: !!game.boat?.t_start_line || me.outcome === "arrived", ghost: !!game.ghost?.t_start_line || gh.outcome === "arrived" };
  page.started = started;
  const mi = mission();
  // A challenge has its own goal: the headline says whether she met it (Sandy: still sailing or not).
  $("r-head").textContent = mi ? missionHead(me.outcome === "goal" || me.outcome === "arrived", mi.goal) : headline(c, started);
  $("r-story").textContent = story(c, started);
  // The three big numbers: days at sea, km of the way covered, and against the ghost.
  const st = game.status;
  const rep = game.boat;
  const target = (rep?.course.target ?? [39.5, -13.5]) as [number, number];
  const radius = (rep?.course.target_radius_m ?? 25000) / 1000;
  const way = rep && rep.lat.length ? Math.max(kmTo([rep.lat[0] as number, rep.lon[0] as number], target) - radius, 0) : 0;
  const left = st ? st.boat.km_to_finish : way;
  const lead = st ? st.lead_km : 0;
  // A challenge (Ines): the crossing's length means nothing, and the ghost line in the stars already
  // tells the ghost's story, so just the days and the km sailed.
  const nums = numbers(c, me.outcome === "arrived" ? way : way - left, way, lead)
    .filter((n, k) => !mi || k < 2)
    .map((n) => (mi && n.unit === "km" ? { value: n.value, unit: "", label: "km sailed" } : n));
  const ghostFinish = { ghostDay: c.ghost.outcome === "arrived" ? c.ghost.days : null, endDay: st?.day ?? me.days, paceKmPerDay: c.ghost.days > 0 ? way / c.ghost.days : 0, courseKm: way };
  // Your calls (hands on only: from base, orders go by satellite and aren't calls).
  $("r-calllist").replaceChildren(
    // After the ghost has finished the gap is counted against her pace, not against a boat standing at the line (helm/story.ts).
    ...callLines(calls, lead, cardsShown > 0, ghostFinish).map((t) => {
      const li = document.createElement("li");
      li.textContent = t;
      return li;
    }),
  );
  drawStars(c as Card & { stars?: Stars; ghost_stars?: Stars });
  $("r-trim").textContent = trimLine(c);
  const trouble: Record<string, string> = { capsize: "knocked flat by a wave", part_failed: "a part broke", ship_strike: "hit by a ship" };
  const line = (who: string, x: Card["boat"]) => {
    const tr = document.createElement("tr");
    const th = document.createElement("th");
    th.textContent = who;
    tr.append(th);
    const cells = [
      OUTCOME[x.outcome] ?? x.outcome,
      `${x.days.toFixed(1)} days`,
      `${Math.round(x.battery_low * 100)}%`,
      x.breakdowns.length ? x.breakdowns.map((b) => trouble[b] ?? b.replace(/_/g, " ")).join("; ") : "none",
      airtimeText(x.airtime),
    ];
    for (const c of cells) {
      const td = document.createElement("td");
      td.textContent = c;
      tr.append(td);
    }
    return tr;
  };
  const table = $("r-table");
  table.innerHTML = "<tr><th></th><th>Outcome</th><th>Time</th><th>Battery low point</th><th>Trouble</th><th>Satellite messages</th></tr>";
  // Her own name on her row (#653): a boat built in the Boatyard is not "Our kayak".
  table.append(line(resultsRowLabel(sailedAs()), me), line("Autopilot ghost", gh));
  // How it ends, in the boat's own words (#234). textContent only: the words come from the simulator.
  const ends = $("r-ends");
  ends.replaceChildren();
  for (const [who, x] of [["You", me], ["Autopilot ghost", gh]] as const) {
    const e = x.ending;
    if (!e) continue;
    const row = document.createElement("div");
    row.className = "end";
    const w = document.createElement("span");
    w.className = "who";
    w.textContent = who;
    const h = document.createElement("span");
    h.className = "head";
    h.textContent = x.outcome === "goal" ? "Still sailing" : e.headline;
    const t = document.createElement("span");
    t.className = "words";
    const when = e.day != null && x.outcome !== "arrived" ? `day ${e.day.toFixed(1)}` : "";
    // Running aground names only the spot ("38.62N 27.91W"): say what happened there.
    const words = /^\d+(\.\d+)?[NS]\s/.test(e.words) ? `came ashore at ${e.words}` : e.words;
    t.textContent = x.outcome === "goal" ? "at the challenge's deadline" : [words, e.where, when].filter(Boolean).join(", ");
    row.append(w, h, t);
    ends.append(row);
  }
  const bits: string[] = [];
  if (c.margin_days !== null) bits.push(c.margin_days > 0 ? `You finished ${c.margin_days.toFixed(1)} days ahead.` : `The ghost finished ${(-c.margin_days).toFixed(1)} days ahead.`);
  if (c.breakdowns_differ) bits.push("Note: different things broke on the two boats, so luck played a part.");
  const air = me.airtime;
  if (air)
    bits.push(
      `Satellite link: ${air.up.messages} reports sent and ${air.down.messages} orders received, ${(air.up.bytes + air.down.bytes).toLocaleString("en-US")} bytes in all. The backup beacon sent ${air.beacon_pings} positions on its own.`,
    );
  const ch = challenges.find((x) => x.id === page.challenge);
  // Plain words (Milo): "1 order given", "Launched 1 May 2020, with breakdowns on."
  const launched = new Date(`${c.launch.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const brk = c.breakdowns_on ? "with breakdowns on" : "with breakdowns off";
  bits.push(`${c.orders.length} order${c.orders.length === 1 ? "" : "s"} given. ${ch ? `Challenge: ${ch.title}, launched` : "Launched"} ${launched}, ${brk}.`);
  // Over the line off Lisbon: the scene moves on to the coast it points at (the line itself is far out at sea).
  if (me.outcome === "arrived" && finishesOffLisbon()) {
    showArrival();
    bits.push(
      landing
        ? "Behind this card: she comes alongside in the marina at Cascais, west of Lisbon. The finish line itself is about 330 km out to sea, too far to see land from; your time stopped there, and the trip in from it is not timed or simulated."
        : "Behind this card: the arrival, off Cabo da Roca, west of Lisbon: the lighthouse on its cliff (the westernmost point of mainland Europe) and the Sintra hills behind. The finish line itself is about 330 km out to sea, too far to see land from.",
    );
  }
  // #335: the browser sails on a lighter weather file than the full runs behind the voyage replays.
  $("r-caveat").textContent = "Sailed in your browser on lighter weather data, so on a long voyage it can differ by days from the full-data voyage replays.";
  $("r-notes").textContent = bits.join(" ");
  const mine = loadMyBoat();
  // A weather challenge's try is kept in this browser for the leaderboard's challenges tab (Rosa's helm/challengeBest.ts). Not a shared voyage: that try was someone else's.
  if (ch && !THEIRS) {
    const st = c as Card & { stars?: Stars; ghost_stars?: Stars };
    const run = (x: Card["boat"], s?: Stars) => ({ stars: s ? s.stars : null, finished: x.outcome === "arrived" || x.outcome === "goal", days: x.days });
    saveChallengeRun(ch.id, run(me, st.stars), { boat: sailedAs(), autopilot: run(gh, st.ghost_stars) });
  }
  // The crossing is kept in this browser so the leaderboard can list the boat under her name (#653).
  // Not a challenge (its own tab keeps those), and not someone else's shared voyage.
  if (!ch && !THEIRS && page.started.me && sailedAs()) saveMyCrossing({ boat: resultsBoatName(sailedAs()), build: c.build, finished: me.outcome === "arrived", days: me.days, day: String(c.launch ?? "").slice(0, 10) });
  // An ocean crossing of your own: your fastest finish from this launch day is kept in this browser (#331; helm/personalBest.ts).
  const pb = $("r-best");
  pb.hidden = true;
  if (!ch && !THEIRS && !WATCH && !RACE) {
    const run = { finished: me.outcome === "arrived", days: me.days };
    const r = savePersonalBest(crossingId(game.boat?.start ?? c.launch, c.breakdowns_on), run, { boat: sailedAs() });
    pb.textContent = bestWords(r, run);
    pb.classList.toggle("new", r.isBest && !!r.before);
    pb.hidden = !pb.textContent;
  }
  openResults(ch ? "challenge" : "crossing", { build: c.build, boatyard: mine ? `./${myBoatYardLink(mine)}` : undefined, raceId: myRaceId(), day: c.launch }, nums, { calls: mode === "hands_on" && !THEIRS });
  void showStanding(c.build);
}

/** Which crossing a personal best belongs to: the launch day, the start, and whether parts could break. */
const crossingId = (launch: string, breakdowns: boolean) => ({ launch, start: [(game.boat?.lat[0] ?? Number.NaN) as number, (game.boat?.lon[0] ?? Number.NaN) as number] as [number, number], breakdowns });

/** Results, "where this leaves you" (one-game plan step 3): the build's place on
 *  the design leaderboard, or the Boatyard's odds for it, and the ways on. Fills
 *  in after the card shows, so a slow or missing file never holds the card up. */
async function showStanding(build: string): Promise<void> {
  const box = $("r-next");
  box.replaceChildren();
  const [board, grid] = await Promise.all([maybeJson<Board>("./leaderboard/board.json"), maybeJson<Grid>("./boatyard/index.json")]);
  if (page.card?.build !== build) return; // a newer game has finished since
  const s = standing(build, board, grid);
  const rate = s.kind === "board" ? s.row.finish_rate : s.kind === "odds" ? (s.build.odds?.odds ?? null) : null;
  // The boat that sailed, under the name she sailed with (#653): a design saved from our kayak used to be called "Our kayak" here.
  const name = resultsBoatName(sailedAs());
  const p = document.createElement("p");
  p.className = "standing";
  // "On your own order" only when the navigator did ask this spell and she stayed off the autopilot (hands on, your own voyage).
  p.textContent = leaves(page.card, rate, name, page.started.me, mode === "hands_on" && !THEIRS && handBackAsked);
  // Not in a challenge (Ines): the odds read as a scolding there, and they belong in the Boatyard.
  if (!mission()) box.append(p);
  const t = standingText(s);
  const smarter = autopilotNote(page.card.autopilot_policy, rate !== null);
  $("r-standing").textContent = `${t.head} ${t.detail}${smarter ? ` ${smarter}` : ""}`;
  page.standing = s.kind;
}

/** F3: the goal, on screen from second one (Leo's first five minutes, Elena). The ghost has no hull of
 * its own on the sea (it's a tag on the horizon once apart), so the words say "from the same start" (Leo). Eight seconds over
 * the opening view, in the clear sky at the top left; a click or a key lets it go early. */
const GOAL_MS = 8000;
/** Lets the goal card go early (a decision has come up under it). Null when it isn't up. */
let endGoal: (() => void) | null = null;

/** A touch screen or a phone-width window: no keys to name. */
const TOUCH = matchMedia("(hover: none) and (pointer: coarse), (max-width: 760px)");
/** A first crossing's tips (helm/guide.ts): one small card at the top left, one at a time, each once ever. */
let guided = false;
let tipUp: TipId | null = null;
let tipTimer = 0;
function hideTip(): void {
  clearTimeout(tipTimer);
  // A crossing that brings no decision for a long while: the steering tip comes anyway, once "nothing to do yet" has gone.
  if (tipUp === "time") window.setTimeout(() => { if (!tipUp && $("decide").hidden) showTip("steer"); }, 40_000);
  tipUp = null;
  document.body.classList.remove("tip-over-notes");
  const t = $("tip");
  t.classList.remove("in");
  window.setTimeout(() => { if (!tipUp) t.hidden = true; }, 500);
}
function showTip(tip: Exclude<TipId, "goal">): void {
  if (!guided || wasSeen(tip) || page.status?.over) return;
  if (tip === "time" && !$("decide").hidden) return; // a decision is already up: it has its own words
  markSeen(tip);
  const w = tipWords(tip, TOUCH.matches, simpleView());
  const t = $("tip");
  t.querySelector("b")!.textContent = w.head;
  t.querySelector("span")!.textContent = w.body;
  t.hidden = false;
  tipUp = tip;
  requestAnimationFrame(() => t.classList.add("in"));
  clearTimeout(tipTimer);
  // The decision's tip stays until the decision is made: time is stopped, there is no hurry.
  $("tip-x").hidden = tip === "call";
  // In a narrow window the notes step down under the tip (helm.html), by its height as it now stands. Not
  // beside a decision: the card is where they would land, and the notes keep their place above it. A tip that
  // is not drawn just now (the drawer is open) has no height to give: the style sheet's own guess stands.
  if (t.offsetHeight > 0) document.body.style.setProperty("--tip-h", `${t.offsetHeight}px`);
  document.body.classList.toggle("tip-over-notes", tip !== "call");
  if (TIP_MS[tip] > 0) tipTimer = window.setTimeout(hideTip, TIP_MS[tip]);
  // The keys it names are on the small line above the instruments too, from now on.
  if (tip === "steer") {
    $("keyhint").hidden = false;
    setTimeout(hideKeyHint, 60_000);
  }
}
$("tip-x").addEventListener("click", hideTip);
// Doing what the steering tip says ends it.
addEventListener("keydown", (e) => {
  if (tipUp === "steer" && ["ArrowLeft", "ArrowRight", "Space"].includes(e.code)) hideTip();
});
function goalCard(km: number, first = false): Promise<void> {
  const card = $("goalcard");
  $("goalkm").textContent = `${Math.round(km).toLocaleString("en-US")} km.`;
  // A first crossing: what the game is and who the ghost is, and it waits to be read (helm/guide.ts).
  if (first) {
    const w = goalWords(km);
    card.querySelector("h2")!.textContent = w.head;
    card.querySelector("p")!.textContent = w.body;
    $("goalmore").textContent = TOUCH.matches ? "Tap to carry on." : "Click or press any key to carry on.";
    $("goalmore").hidden = false;
    card.classList.add("first");
  }
  card.hidden = false;
  document.body.classList.add("goal");
  judging = qstat.source === "auto" && !qstat.stepped;
  requestAnimationFrame(() => card.classList.add("in"));
  page.scene = "goal";
  return new Promise((done) => {
    let over = false;
    const end = () => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      removeEventListener("keydown", end);
      removeEventListener("pointerdown", end);
      card.classList.remove("in");
      document.body.classList.remove("goal");
      page.scene = "";
      setTimeout(() => (card.hidden = true), 800);
      endGoal = null;
      done();
    };
    endGoal = end;
    // ?hold=goal keeps it up, for frames on slow software graphics.
    const timer = params.get("hold") === "goal" ? 0 : setTimeout(end, first ? TIP_MS.goal : GOAL_MS);
    addEventListener("keydown", end);
    addEventListener("pointerdown", end);
  });
}

/** The card's small map: both whole tracks, drawn once on the chart's land. */
function drawResultMap(): void {
  const cv = $<HTMLCanvasElement>("r-map");
  if (!chartBounds || !game.boat || !(game.ghost || WATCH)) {
    cv.hidden = true;
    return;
  }
  const m = new Chart(cv, landImg, chartBounds);
  const both = game.ghost ? [game.boat, game.ghost] : [game.boat]; // a watched voyage is one track
  m.setLanes(game.ghost ? [{ rep: game.boat, colours: TRACK.kayak }, { rep: game.ghost, colours: GHOST }] : [{ rep: game.boat, colours: TRACK.kayak }]);
  // Framed on what was sailed (Ines): both tracks with a margin, at the map's own shape, so a short
  // voyage isn't a stub in the corner. The finish, when it's off the frame, is an arrow at the edge.
  const pts: [number, number][] = [];
  for (const r of both)
    for (let i = 0; i < r.lat.length; i++) if (r.lat[i] != null && r.lon[i] != null) pts.push([r.lat[i] as number, r.lon[i] as number]);
  const target = game.boat.course.target as [number, number];
  const COS40 = Math.cos((40 * Math.PI) / 180);
  let [la0, la1, lo0, lo1] = [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))];
  const whole = lo1 - lo0 > 40;
  if (!whole && pts.length) {
    // At least 8 degrees of longitude, and the canvas's 16:10 shape.
    const cx = (lo0 + lo1) / 2;
    const cy = (la0 + la1) / 2;
    let wLon = Math.max(8, (lo1 - lo0) * 1.5);
    let hLat = Math.max((la1 - la0) * 1.5, (wLon * COS40 * 10) / 16);
    wLon = Math.max(wLon, (hLat * 16) / 10 / COS40);
    hLat = (wLon * COS40 * 10) / 16;
    [la0, la1, lo0, lo1] = [cy - hLat / 2, cy + hLat / 2, cx - wLon / 2, cx + wLon / 2];
    m.setView({ lonMin: lo0, lonMax: lo1, latMin: la0, latMax: la1 });
  }
  // Drawn after the card lays out, so the canvas has its size.
  requestAnimationFrame(() => {
    m.draw(1e9, performance.now());
    if (whole || !pts.length) return;
    const g = cv.getContext("2d")!;
    const dpr = cv.width / Math.max(1, cv.getBoundingClientRect().width);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = cv.width / dpr;
    const H = cv.height / dpr;
    const [ex, ey] = m.xy(...(lastFix(game.boat!) ?? pts[0]));
    const [fx, fy] = m.xy(target[0], target[1]);
    const finishOff = !(fx >= 0 && fx <= W && fy >= 0 && fy <= H);
    const left = Math.round(game.status?.boat.km_to_finish ?? 0).toLocaleString("en-US");
    g.font = "600 11px system-ui, sans-serif";
    // Where the "km to the finish" words sit in the top-right corner, so the end's own label keeps clear of them (Elena: text on text).
    const finishBox = finishOff ? { x0: W - 22 - g.measureText(`${left} km to the finish`).width, x1: W, y0: 4, y1: 24 } : null;
    // Where it ended, named (Ines): "Went silent", "Caught in fishing gear"...
    const end = page.card?.boat;
    if (end && end.outcome !== "arrived" && end.ending?.headline) {
      g.font = "600 11px system-ui, sans-serif";
      g.textAlign = ex > W * 0.6 ? "right" : "left";
      g.textBaseline = "alphabetic"; // the finish words below set "middle" on this same canvas
      g.fillStyle = "rgba(255,200,150,.95)";
      // A challenge met reads "Still sailing", as the headline does (Ines: one story, not "Made it").
      const word = mission() && end.outcome === "goal" ? "Still sailing" : end.ending.headline;
      const lx = ex + (ex > W * 0.6 ? -10 : 10);
      const tw = g.measureText(word).width;
      const [x0, x1] = ex > W * 0.6 ? [lx - tw, lx] : [lx, lx + tw];
      const hits = (y: number) => !!finishBox && x1 > finishBox.x0 && x0 < finishBox.x1 && y > finishBox.y0 && y - 11 < finishBox.y1;
      // Above the end marker, or below it when there's no room above or the finish's words are there.
      const ly = ey < 24 || hits(ey - 10) ? ey + 18 : ey - 10;
      // A dark halo, so a track line under the label never runs through the words (Ines).
      g.strokeStyle = "rgba(8,18,32,.9)";
      g.lineWidth = 3;
      g.lineJoin = "round";
      g.strokeText(word, lx, ly);
      g.fillText(word, lx, ly);
    }
    if (!finishOff) return;
    // The finish, off the frame: in the top-right corner, "4,728 km to the finish ▶", the arrow
    // pointing its way, clear of the end marker (Ines, Leo).
    const ang = Math.atan2(fy - ey, fx - ex);
    const ax = W - 12;
    const ay = 14;
    g.save();
    g.translate(ax, ay);
    g.rotate(ang);
    g.fillStyle = "rgba(255,255,255,.9)";
    g.beginPath();
    g.moveTo(6, 0);
    g.lineTo(-4, -5);
    g.lineTo(-4, 5);
    g.closePath();
    g.fill();
    g.restore();
    g.font = "600 11px system-ui, sans-serif";
    g.textAlign = "right";
    g.textBaseline = "middle";
    g.fillStyle = "rgba(235,242,250,.92)";
    g.fillText(`${left} km to the finish`, ax - 10, ay);
    // The race's start line runs through the frame without its words on a small map: name it.
    const west = game.boat!.course.west_line as [number, number][];
    const seen: [number, number][] = [];
    for (let k = 0; k + 1 < west.length; k++)
      for (let f = 0; f <= 1; f += 0.05) {
        const [x, y] = m.xy(west[k][0] + (west[k + 1][0] - west[k][0]) * f, west[k][1] + (west[k + 1][1] - west[k][1]) * f);
        if (x > 70 && x < W - 4 && y > 34 && y < H - 8) seen.push([x, y]);
      }
    if (seen.length) {
      // Halfway along the part in view, the words to its left so they never run off the edge.
      const [x, y] = seen[Math.floor(seen.length / 2)];
      g.textAlign = "right";
      g.textBaseline = "middle";
      g.font = "600 10px system-ui, sans-serif";
      g.fillStyle = "rgba(255,255,255,.7)";
      g.fillText("start line", x - 6, y);
    }
  });
}

/** The last position a replay has, for the results map. */
function lastFix(r: Replay): [number, number] | null {
  for (let i = r.lat.length - 1; i >= 0; i--) if (r.lat[i] != null && r.lon[i] != null) return [r.lat[i] as number, r.lon[i] as number];
  return null;
}

/** True when this game's finish is the usual one, the race's line west of Lisbon (39.5N 13.5W). */
function showArrival(): void {
  if (!arrival) aimAt(bearing(ARRIVAL_AT, [CABO_DA_ROCA.lat, CABO_DA_ROCA.lon]));
  arrival = [ARRIVAL_AT[0], ARRIVAL_AT[1]];
  page.arrival = true;
}

/** Put the finish banner in the empty sky, clear of the boat (mast and all), the cape and its lighthouse, for the whole push in. */
function placeArrivalBanner(banner: HTMLElement): void {
  if (!arrival) return;
  const r = renderer.domElement.getBoundingClientRect();
  const capeBearing = bearing(arrival, [CABO_DA_ROCA.lat, CABO_DA_ROCA.lon]);
  const light = LANDMARKS.find((l) => l.key === "cabodaroca");
  const o = light ? landmarkOffset(light, arrival[0], arrival[1]) : { x: 0, z: 0 };
  const lightTop = new THREE.Vector3(o.x, (light?.base ?? 0) + (light?.light?.focal ?? 0) + 6, o.z);
  const yaw = smoothYaw ?? 0;
  const half = spec.length / 2;
  const tall = filmHost.height?.() ?? 0;
  const keep: Box[] = [];
  let boatSide = -1;
  let held: [number, number] | undefined;
  for (const t of [0, ARRIVAL_S]) {
    const s = arrivalShot(filmHost, capeBearing, arrivalStill ? 0 : t, held);
    held = s.held;
    boatSide = s.boat < 0 ? -1 : 1;
    const at = (p: THREE.Vector3) => onScreen(s, r.width, r.height, p);
    const tg = controls.target;
    const pts = [-1, 1].map((k) => at(new THREE.Vector3(tg.x + k * half * Math.cos(yaw), 0, tg.z - k * half * Math.sin(yaw))));
    pts.push(at(new THREE.Vector3(tg.x, Math.max(tall, 0.8), tg.z)));
    const pad = 16;
    keep.push({ x0: Math.min(...pts.map((p) => p.x)) - pad, y0: Math.min(...pts.map((p) => p.y)) - pad, x1: Math.max(...pts.map((p) => p.x)) + pad, y1: Math.max(...pts.map((p) => p.y)) + pad });
    // The cape: from its tip (left of the light) along the land to the frame's right edge, the light's top down to the sea.
    const l = at(lightTop);
    const sea = at(new THREE.Vector3(o.x, 0, o.z));
    keep.push({ x0: l.x - 0.3 * r.width, y0: l.y - 14, x1: r.width, y1: sea.y + 10 });
  }
  const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--bar")) || 0;
  const spot = bannerSpot({ w: r.width, h: r.height, top: bar }, { w: banner.offsetWidth, h: banner.offsetHeight }, keep, boatSide);
  banner.style.left = `${Math.round(r.left + spot.x)}px`;
  banner.style.top = `${Math.round(r.top + spot.y)}px`;
  page.arrivalBanner = { where: spot.where, covers: spot.covers };
}

/** The finish scene: the view cuts to the coast the finish points at, the camera
 *  swings slowly round the boat, and a banner says so. The results follow after a
 *  few seconds, or at once on a click or key. */
async function arrivalScene(c: Card, seconds = ARRIVAL_S): Promise<void> {
  setOnboard(false, true); // the finish scene composes its own shot, and hands back the camera beside her
  showArrival();
  page.scene = "arrival";
  const ahead = c.margin_days !== null && c.margin_days > 1; // within a day is "level" on the results card (review of #695)
  $("arrivehead").textContent = `You made it, after ${c.boat.days.toFixed(1)} days at sea${ahead ? `, ${c.margin_days!.toFixed(1)} days ahead of the ghost` : ""}!`;
  // The scene's own shot (the frame loop runs it): held still for reduced motion.
  arrivalStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
  arrivalT = 0;
  arrivalHeld = null;
  const hand = { off: camera.position.clone().sub(controls.target), fov: camera.fov };
  const banner = $("arrive");
  banner.hidden = false;
  placeArrivalBanner(banner);
  const replace = () => placeArrivalBanner(banner);
  addEventListener("resize", replace);
  document.body.classList.add("arriving"); // the panels step aside for the view
  await new Promise<void>((done) => {
    const end = () => {
      clearTimeout(timer);
      removeEventListener("keydown", end);
      $("arrivego").removeEventListener("click", end);
      done();
    };
    const timer = setTimeout(end, seconds * 1000);
    addEventListener("keydown", end);
    $("arrivego").addEventListener("click", end);
  });
  banner.hidden = true;
  removeEventListener("resize", replace);
  document.body.classList.remove("arriving");
  page.scene = "";
  // Back to the hand camera where it was, looking the same way: the coast stays behind the card.
  camera.fov = hand.fov;
  camera.updateProjectionMatrix();
  camera.position.copy(controls.target).add(hand.off);
  controls.update();
}

function finishesOffLisbon(): boolean {
  const t = (game.boat?.course.target ?? [39.5, -13.5]) as [number, number];
  return kmTo(t, [39.5, -13.5]) < 100;
}

// ---------- start ----------
/** Fill the challenge picker once challenges.json has loaded (hidden without it). */
function showChallenges(): void {
  if (!challenges.length) return;
  const sel = $<HTMLSelectElement>("challenge");
  for (const c of challenges) {
    const o = document.createElement("option");
    o.value = c.id;
    o.textContent = `${c.n ? `${c.n}.` : "Bonus:"} ${c.title} (${startLabel(c)})`;
    sel.append(o);
  }
  $("chpick").hidden = !!shared;
  // "Sail this sea" on the Sea page asks for the weather that matches its sea (?challenge=).
  const asked = askedChallenge(location.search, challenges.map((c) => c.id), !!shared);
  if (asked) sel.value = asked;
  page.asked = asked ?? "";
  showChallenge();
}

/** The chosen challenge's story replaces the launch day. */
function showChallenge(): void {
  const c = chosenChallenge();
  $<HTMLSelectElement>("launch").disabled = !!c || !!shared;
  $("chstory").hidden = !c;
  // A storm challenge's briefing has its own honesty note, so the shorter one would say it twice.
  $("chnote").hidden = !c?.weather_note || !!c?.goal?.storm;
  $("chover").hidden = !c;
  if (!c) return;
  $("chstory").textContent = `${c.story} The drop is at noon UTC on ${startLabel(c)}.`;
  // A challenge with a goal: the goal and the stars, in a few short lines, then the honesty note.
  const brief = $("chbrief");
  brief.hidden = !c.goal;
  if (c.goal) {
    const b = briefing(c.goal, c.start);
    $("chstory").textContent = `${startLabel(c)}. ${b.lines.join(" ")}`;
    const ul = brief.querySelector("ul")!;
    ul.replaceChildren(
      ...b.stars.map((t) => {
        const li = document.createElement("li");
        li.textContent = t;
        return li;
      }),
    );
    brief.querySelector(".honest")!.textContent = c.goal.storm ? HONEST : "";
  }
  // Storm boost (#117) is ignored for now: storms sail on plain ERA5, so say so.
  $("chnote").textContent = c.weather_note;
}
async function begin(): Promise<void> {
  foresee = null;
  arrival = null;
  page.arrival = false;
  landing = null;
  page.landing = false;
  page.landingAt = null;
  // An index into the six odds launches, or a day: the default is 23 Apr 2020, a good
  // day (Hs 0.9 m, 12 kt from the SW, Sam's pick); 1 Apr, the tail of a gale, is "Rough start".
  const lv = $<HTMLSelectElement>("launch").value;
  const launch: number | string = /^\d+$/.test(lv) ? Number(lv) : lv;
  const safe = $<HTMLInputElement>("safe").checked;
  const breakdowns = $<HTMLInputElement>("breakdowns").checked;
  mode = (document.querySelector<HTMLInputElement>('input[name="mode"]:checked')?.value as Mode) ?? "hands_on";
  // Hands on starts on the ghost's autopilot (#327); "auto" is a hands-on
  // order, so base keeps its old first draft, straight at the finish.
  order = mode === "base" ? "finish" : "auto";
  if (!WATCH && !(await sandboxThere(sandboxBase))) {
    page.error = "no simulator files";
    $("startmsg").textContent = "The simulator files aren't published on this copy of the site yet, so there's nothing to sail. Try the live site.";
    // A race link went straight to the sea: bring the card back so the message shows.
    $("loading").hidden = true;
    $("start").hidden = false;
    return;
  }
  await challengesReady;
  const ch = SPECTATE ? undefined : chosenChallenge();
  if (shared && params.get("c") && !ch) {
    page.error = "no challenge files";
    $("startmsg").textContent = "That link is for a weather challenge whose weather isn't on this copy of the site. Try the live site.";
    return;
  }
  page.challenge = ch?.id ?? "";
  page.startPort = shared ? "" : $<HTMLSelectElement>("port").value;
  const hb = handBoat();
  const prologue = !shared && !SPECTATE && !!hb && !$("prologuepick").hidden && $<HTMLInputElement>("prologue").checked;
  // From the dock (helm/dock.ts): she casts off and motors out while the simulator loads. A challenge or
  // another port has its own start, and the harbour prologue is its own leaving: those cut straight to the sea.
  const leaving = !!dock && !prologue && leavesFromDock(page.startPort, !!ch);
  if (!leaving) endDock();
  if (prologue) await runPrologue(hb!);
  $("start").hidden = true;
  if (leaving && dock) {
    dock.cruise = spec.cruiseSpeed;
    dock.leave();
    dockLeftAt = performance.now();
    document.body.classList.remove("docked");
    document.body.classList.add("docking");
    $("dockbanner").hidden = false;
  }
  $("loading").hidden = false;
  setBusy(true, WATCH ? "Loading the voyage..." : RACE ? "Getting both boats ready..." : "Loading the simulator (about 30 MB the first time)...");
  if (!SPECTATE && !ONE_CLICK && !/%/.test($("loadtext").textContent ?? "")) $("loadtext").textContent = "Loading the simulator (about 30 MB the first time)...";
  try {
    if (shared) {
      const v = await game.load(shared, ch && bundleUrl(ch, challengesBase), RESUMED);
      useBoat(game.boatBase);
      page.status = v.status;
      wasSnagged = v.status.snagged; // a voyage left while snagged: its working loose is still told
      mode = v.status.mode ?? "hands_on";
      const o = v.orders.at(-1);
      // "azores" is an order to the autopilot (its route by the islands), not a heading to show.
      if (o) [order, power] = [(o.heading as string) === "azores" || (o.heading as string) === "clear" ? "auto" : o.heading, o.power];
      else order = mode === "base" ? "finish" : "auto";
      // Once taken, the Azores call is not made again, even if she has steered herself since.
      if (v.orders.some((x) => (x.heading as string) === "azores")) asked.azores = true;
      sailOrder = v.status.order.sails ?? null;
      engineOrder = v.status.order.engine ?? null;
      if (RESUMED) {
        // Back at the speed you left it at, once you press play (it opens paused, to look around).
        const was = loadVoyage();
        const r = was?.code === shared ? (was.rate === SAVED_REAL_TIME ? REAL_TIME : was.rate) : 0;
        keptBoat = was?.code === shared ? was.boat : "";
        keptLeft = was?.code === shared ? was.left : null;
        if ([REAL_TIME, 1, 6, 24, 96].includes(r)) lastRate = r;
        // A challenge's one big call was asked before you left: it isn't asked twice.
        const callDay = mission()?.goal.call_day;
        if (callDay != null && v.status.day > callDay) asked.mission = true;
        // An order sent in the last moment before you left may not have reached the save's code
        // (the simulator was busy, the page closed): it is given again now, so the helm comes
        // back as you left it. Hands on only: from base an order is a satellite message.
        const last = was?.code === shared ? was.order : null;
        if (last && mode === "hands_on" && !v.status.over && !v.status.no_link && !sameOrder(last, { heading: order, power, sails: sailOrder, engine: engineOrder })) {
          [order, power, sailOrder, engineOrder] = [last.heading, last.power, last.sails, last.engine];
          await game.order(order, power, sailOrder, engineOrder);
          page.status = game.status;
        }
        // Left while slowed for a blow or a night: the hand-back is taken up again (#657).
        const slowed = mode === "hands_on" && !v.status.over ? backOnResume(was, shared, { heading: order, power, sails: sailOrder, engine: engineOrder }) : null;
        if (slowed) takeUpSlowdown(slowed, (page.status ?? v.status).boat.km_to_finish);
      }
    } else if (SPECTATE) {
      // A recorded voyage (its file is the game) or a race (the source knows its boats and launch).
      // No order goes: the autopilots sail.
      page.status = await game.start(0, false, false);
      useBoat(game.boatBase);
      mode = "hands_on";
      if (page.race) raceLook(page.race.names);
    } else {
      const pick = chosenBoat();
      const mine = loadMyBoat();
      sailedName = $("ss-boatname").textContent ?? "";
      const boat = pick === MINE && mine ? mine.choices : pick || undefined;
      page.status = await game.start(launch, safe, breakdowns, mode, ch && { id: ch.id, bundle: bundleUrl(ch, challengesBase) }, boat, page.startPort, mode === "hands_on" ? { heading: order, power, sails: sailOrder, engine: engineOrder } : undefined);
      useBoat(game.boatBase);
      rememberBoat(pick, mine);
      if (mode !== (page.status.mode ?? "hands_on")) {
        mode = "hands_on";
        note("This copy of the simulator only has the hands-on helm, so that's what you've got.", "Day 0", TONE_COLOUR.warn);
      }
      // Hands on: the first order goes at once. From base, the boat sails the launch route until base sends one.
      if (mode === "hands_on" && !game.firstOrderSent) await game.order(order, power, sailOrder, engineOrder);
      else draft = true; // ready to send
      page.status = game.status;
    }
    if (leaving) await dockCut();
    startMs = utc(game.boat!.start);
    page.ready = true;
    sailedAt = performance.now();
    shownTo = shared ? lastHour(game.boat!) : 0;
    // Your own voyage comes back on the day that was on the screen when you left, not where the
    // simulator had run ahead to (half a day at 6 h a second): the picture plays on from there.
    if (RESUMED && keptLeft !== null) shownTo = Math.min(shownTo, keptLeft * 24);
    hour = shownTo;
    // What happened before you left was told then: it isn't told again over the welcome.
    if (RESUMED) for (const who of ["boat", "ghost"] as const) shownEvents[who] = rep(who)?.events.filter((e) => isNotable(e) && e.h <= hour + 1e-6).length ?? 0;
    lastCallH = shared ? hour : -Infinity; // a shared game's quiet spell starts where it was left
    resetPois();
    present();
    newEvents();
    await refreshForecast();
    chart?.setLanes(game.ghost ? [{ rep: game.boat!, colours: TRACK.kayak }, { rep: game.ghost, colours: GHOST }] : [{ rep: game.boat!, colours: TRACK.kayak }]);
    chartDirty = true;
    document.body.classList.toggle("watching", WATCH);
    if (WATCH) watchLook();
    document.body.classList.toggle("racing", RACE);
    const d = `Day ${page.status!.day.toFixed(1)}`;
    if (RESUMED) note(welcomeBack(hour / 24, keptLeft), `Day ${(hour / 24).toFixed(1)}`, TONE_COLOUR.info);
    else if (shared) note(`A shared game, back where it was left on day ${page.status!.day.toFixed(1)}. The helm is yours.`, d, TONE_COLOUR.info);
    else if (mode === "base")
      note("You're at the base station. Pick a heading and a power and send it: it reaches the boat at its next check-in. Until then the boat follows the launch route.", d, TONE_COLOUR.info);
    // A crossing of your own that you have finished before from this day: the time to beat (#331).
    if (!RESUMED && !shared && !WATCH && !RACE && !ch && game.boat) {
      const best = loadPersonalBest(crossingId(game.boat.start, $<HTMLInputElement>("breakdowns").checked));
      if (best) note(toBeatWords(best), d, TONE_COLOUR.info);
    }
    // The game's hints are one coach line in the orders drawer, open for the first seconds (Leo's plan).
    if (page.status?.over) await finish();
    // Time runs from the start, at the speed a hop used to play at. A shared game opens
    // paused where it was left; ?clock=paused starts paused (for tests).
    forecastAt = page.status!.day * 24;
    document.body.classList.add("sailing");
    // The simple view for a plain crossing you steer (helm/calm.ts); "More" there shows every instrument.
    // Its line runs from the Chesapeake Bay to Portugal, so only that crossing gets it: another start port or finish keeps the instruments.
    document.body.classList.toggle("calm", !SPECTATE && !PRACTICE && mode !== "base" && !page.challenge && !page.status?.sailing && !page.startPort && finishesOffLisbon());
    let hudAsked: string | null = null;
    try {
      hudAsked = localStorage.getItem(DETAILS_KEY);
    } catch {
      /* private mode */
    }
    setDetails(wantsDetails(location.search, hudAsked), false);
    const coach = shared || SPECTATE ? null : mode === "base" ? "Pick a heading and power, then send it: it reaches the boat at its next check-in." : "The autopilot is steering, just like the ghost's. To get ahead, you'll have to make better calls than it does. The first one is coming.";
    $("loading").hidden = true;
    if (shared || params.get("clock") === "paused" || page.status?.over) setRate(0);
    // A watched voyage opens already playing in real time (John, T2); the speed bar is right there.
    else if (WATCH) setRate(REAL_TIME);
    // A race opens paused, as the race page does today (Maya, 13 Nov: not on John's list, so unchanged
    // until he rules); Real time is first on the bar (T1).
    else if (RACE) setRate(0);
    else {
      // The first hours at an hour a second, so the first thing a player sees is the morning of the drop.
      setRate(1);
      lastRate = DEFAULT_RATE; // a pause then carries on at the usual speed
      easeUpAt = hour + FIRST_HOURS;
    }
    // One thing to read at a time (Leo): the goal card first, then the drawer with its coach line
    // and the key hint; the sound ask a minute in.
    const opening = () => {
      // In the simple view the drawer never opens by itself: "Steer" is on the bar (helm/calm.ts).
      hud.sailing(document.body.classList.contains("calm") && !document.body.classList.contains("details") ? null : coach);
      $("keyhint").hidden = false;
      setTimeout(hideKeyHint, 60_000);
    };
    if (!shared && !SPECTATE && mode === "hands_on" && !chosenChallenge() && finishesOffLisbon() && !page.status?.over) {
      hud.sailing(null); // the bar steps away; the drawer waits for the card
      // A first crossing (helm/guide.ts): the goal in full, then one tip at a time. The drawer stays shut
      // until the player opens it: its dial, buttons, slider and forecast all at once were a wall (John, 24 Nov).
      guided = NEWCOMER || LEARNING;
      page.guided = guided;
      if (guided) markSeen("goal");
      // Someone who has finished a crossing before (not merely saved a boat or opened another page: they
      // still get the drawer and its coach line): the goal card and the key hint, and the drawer stays shut for
      // them too. It used to slide open by itself with its coach line and about 20 other pieces of text,
      // on every "Play again" (new-player playtest, Dec 2026). The Orders tab is on the left edge.
      const quiet = () => {
        hud.sailing(null);
        $("keyhint").hidden = false;
        setTimeout(hideKeyHint, 60_000);
      };
      void goalCard(page.status!.boat.km_to_finish, guided).then(guided ? () => showTip(wasSeen("call") ? "steer" : "time") : finishedACrossing() ? quiet : opening);
    } else {
      opening();
      // A first crossing picked up again (Continue your voyage): the tips not yet shown still come.
      if (LEARNING && RESUMED && mode === "hands_on" && !page.status?.over) guided = page.guided = true;
    }
    askSoundLater();
  } catch (e) {
    $("loading").hidden = true;
    // A start that failed on her way out: back alongside, behind the card and its message.
    if (dock) {
      dock.reset();
      document.body.classList.remove("docking");
      document.body.classList.add("docked");
      $("dockbanner").hidden = true;
    }
    const err = String(e);
    if (/NO_PORTS/.test(err)) {
      page.error = "no ports in the simulator";
      setBusy(false);
      $("startmsg").textContent = "The simulator published on this site can't start from a port yet; it's being updated. Start from our usual drop for now.";
    } else if (/BAD_PORT/.test(err)) {
      page.error = "port not sailable here";
      setBusy(false);
      $("startmsg").textContent = `${err.replace(/^.*BAD_PORT\s*/, "").replace(/^./, (c) => c.toUpperCase())}. Pick another port, or start from our usual drop.`;
    } else if (/NO_CHALLENGES/.test(err)) {
      page.error = "no challenges in the simulator";
      setBusy(false);
      $("startmsg").textContent = "The simulator published on this site doesn't know the weather challenges yet; it's being updated. Pick a 2020 launch for now.";
    } else if (/NO_BOAT/.test(err)) {
      page.error = "no such boat in the simulator";
      setBusy(false);
      $("startmsg").textContent = "The simulator published on this site doesn't have that boat yet; it's being updated. Pick our kayak for now.";
    } else if (/NO_HELM/.test(err)) {
      page.error = "no helm in the simulator";
      setBusy(false);
      $("startmsg").textContent = "The simulator published on this site doesn't have the helm game yet; it's being updated. Try again later.";
    } else if (/BAD_CODE/.test(err)) {
      page.error = "bad share link";
      setBusy(false);
      // A saved crossing the simulator won't sail the same way again (it has been updated since)
      // can't be continued: say so once, and stop offering it.
      // The Set sail card comes back whole (it isn't built for a link's game), with why.
      if (RESUMED) {
        clearVoyage();
        try {
          sessionStorage.setItem(LOST_KEY, "1");
        } catch {
          // no storage: the card still comes back, without the line
        }
        return location.replace(location.pathname);
      }
      $("startmsg").textContent = `That share link didn't open: ${err.replace(/^.*BAD_CODE\s*/, "")}. Start a new game instead.`;
      history.replaceState(null, "", location.pathname);
    } else if (/NO_RACE/.test(err)) {
      page.error = "no race in the simulator";
      setBusy(false);
      $("startmsg").textContent = "The simulator published on this site can't run a race on this screen yet; it's being updated. You can set sail yourself instead.";
    } else if (WATCH) {
      page.error = "no such voyage";
      setBusy(false);
      $("startmsg").textContent = `That voyage didn't open (${e instanceof Error ? e.message : String(e)}). You can set sail yourself instead.`;
    } else {
      fail(e);
      $("startmsg").textContent = `The simulator couldn't start: ${e instanceof Error ? e.message : String(e)}`;
    }
    $("start").hidden = false;
    return;
  }
  setBusy(false);
  showOrder();
}

const GHOST = { main: "#c8d4e6", beacon: "#e0e8f4", glow: "rgba(200,212,230,0.7)" };

for (const [id, h] of [["b-auto", "auto"], ["b-finish", "finish"], ["b-route", "route"]] as const) $(id).addEventListener("click", () => void setOrder(h));
$<HTMLInputElement>("power").addEventListener("input", (e) => {
  power = Number((e.target as HTMLInputElement).value) / 100;
  showOrder();
});
$<HTMLInputElement>("power").addEventListener("change", () => void setOrder(order, power));
$("s6").addEventListener("click", () => void sail("6h"));
$("sday").addEventListener("click", () => void sail("day"));
// The simple view's Steer and Map press the buttons they stand for (helm/calm.ts).
initCalm({ steer: () => $("orders-tab").click(), map: () => $("mapbtn").click() });
$("nl-end").addEventListener("click", () => void sail("end"));
// A tap on a locked control says why (Leo). Inert controls don't get the click; their drawer does.
$("orders").addEventListener("click", (ev) => {
  if (!linkCut || ev.target !== $("orders")) return;
  const hit = LOCKED_IDS.some((id) => {
    const el = document.getElementById(id);
    if (!el || el.hidden) return false;
    const r = el.getBoundingClientRect();
    return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
  });
  if (hit) note("No link: she can't hear you.", `Day ${(page.status?.day ?? 0).toFixed(1)}`, TONE_COLOUR.warn);
});
$("sevent").addEventListener("click", () => void sail("event"));
$("go").addEventListener("click", () => void begin());
// F1 (Leo's first five minutes, Elena): the title's Set sail, helm.html?sail, goes straight to the sea
// on the defaults (our kayak, or my boat; the good-weather launch day; the usual drop), no start card.
// Any trouble starting brings the start card back with its message.
if (ONE_CLICK) {
  document.body.classList.add("oneclick");
  $("start").hidden = true;
  $("loadtext").textContent = "Getting the weather ready…";
  $("loading").hidden = false;
  // She is seen lying at the pier before she casts off: begin() waits for the harbour to be drawn, but
  // never long (a slow connection casts off into a harbour still arriving, as a quick press of Set sail does).
  const harbourDrawn = new Promise<void>((done) => {
    const t0 = performance.now();
    const look = () => (!NEWCOMER || !dock || (page.frames > 2 && page.land.buildings > 0) || performance.now() - t0 > 2500 ? done() : void setTimeout(look, 100));
    look();
  });
  void Promise.allSettled([challengesReady, harbourDrawn]).then(() => void begin());
}
$("send").addEventListener("click", () => void sendOrder());
$("share").addEventListener("click", () => void shareLink());
// The boats you can sail: our kayak, and the stock boats Maya cleared for play.
const BOAT_BLURB: Partial<Record<string, string>> = {
  stock_cruiser31: "a 9.5 m sailing yacht with a keel and a small diesel engine for calms. The sails trim and reef themselves; you steer and say how hard the engine works.",
  stock_pearson31_2:
    "the Randolph team's own 9.4 m yacht, as we've modelled it from the builder's numbers: heavier and steadier than the cruiser, with a deep keel and a diesel. The sails trim and reef themselves; you steer and say how hard the engine works.",
  stock_sail_drone7:
    "a 7 m robot boat, like the ones scientists send out for months at a time. Its rigid wing turns itself to the wind; there's no motor, so you only steer.",
  stock_ocean_rower45:
    "an 8.6 m ocean rowing boat with a crew of four: two row while two rest, day and night, and they tire over the weeks. In head winds and gales they put out a parachute anchor and wait. You steer; they row.",
  stock_dinghy14:
    "the 4.2 m dinghy people learn to sail in, here with nobody aboard and an autopilot on the tiller. A real one stays upright because its sailor leans out; with nobody to do that, a squall can knock it flat, and it stays over. Honest physics: see how far it gets.",
  stock_beachcat16:
    "the 5 m twin-hulled beach catamaran, here with nobody aboard and an autopilot steering. It's quick, but its crew normally hang out on wires to hold it down; with nobody there the autopilot sails it gently, and a squall can still flip it. A catamaran stays upside down.",
};
for (const k of PLAYABLE_STOCK) {
  const label = document.createElement("label");
  const input = document.createElement("input");
  input.type = "radio";
  input.name = "boat";
  input.value = k;
  const b = document.createElement("b");
  b.textContent = playerName(k);
  label.append(input, " ", b, `: ${BOAT_BLURB[k] ?? "a ready-made boat, sailed as it comes."}`);
  $("boats").append(label);
}
// "My boat" (saved in the Boatyard, or the boat sailed here last): it's ticked to start with. A Boatyard
// design gets its own row; the planned kayak or a stock boat ticks the row that's already there.
const MINE = "mine";
const startMine = shared ? null : loadMyBoat();
const isPlannedKayak = (b: MyBoat) => b.kind === "yard" && b.base === "kayak" && b.hash === "";
const rowFor = (b: MyBoat) => (isPlannedKayak(b) ? "" : b.kind === "stock" ? b.base : MINE);
const boatRow = (v: string) => document.querySelector<HTMLInputElement>(`input[name="boat"][value="${CSS.escape(v)}"]`);
if (startMine) {
  // A stock boat this page doesn't list gets its own row too.
  const v = boatRow(rowFor(startMine)) ? rowFor(startMine) : MINE;
  if (v === MINE) {
    const label = document.createElement("label");
    const input = Object.assign(document.createElement("input"), { type: "radio", name: "boat", value: MINE });
    // The name is the player's own text: textContent only.
    const b = Object.assign(document.createElement("b"), { textContent: startMine.name });
    const asBuilt = randolphAsBuilt(startMine);
    const words = asBuilt === "reve1" ? ": the Randolph team's current wing-sail robot boat design. Wind only: you steer." : asBuilt === "revb" ? ": the Randolph team's earlier wing-sail robot boat, as built. Wind only: you steer." : asBuilt === "revc" ? ": the Randolph team's Rev C5 wing-sail robot boat design (they have since moved on to Rev E1). Wind only: you steer." : startMine.kind === "yard" ? ": your boat from the Boatyard." : ": your boat.";
    label.append(input, " ", b, words);
    $("boats").querySelector("legend")!.after(label);
  }
  boatRow(v)!.checked = true;
}
/** The boat picked on the start card: "" for our kayak, "mine" for the saved Boatyard design, else a stock id. */
function chosenBoat(): string {
  return document.querySelector<HTMLInputElement>('input[name="boat"]:checked')?.value ?? "";
}
/** Start each boat at its autopilot's own power: 25% for the kayak and Boatyard designs, 70% engine for a yacht. */
function powerFor(pick: string): void {
  power = isStock(pick === MINE ? String(startMine?.choices.base ?? "") : pick) ? 0.7 : 0.25;
  $<HTMLInputElement>("power").value = String(Math.round(power * 100));
}
/** The boat a new game sails becomes "my boat" (unless it already is), so the other pages carry it on. */
function rememberBoat(pick: string, mine: MyBoat | null): void {
  if (pick === MINE || (mine && rowFor(mine) === pick)) return;
  if (isStock(pick)) saveMyBoat({ kind: "stock", base: pick, hash: "", name: playerName(pick), choices: { base: pick } });
  else saveMyBoat({ kind: "yard", base: "kayak", hash: "", name: "Our kayak", choices: {} });
}
powerFor(chosenBoat());
for (const r of Array.from(document.querySelectorAll<HTMLInputElement>('input[name="boat"]'))) r.addEventListener("change", () => powerFor(r.value));
$("boats").addEventListener("change", () => showProloguePick());

// Base mode turns the boat's own battery guard on by default, as the simulator does.
for (const r of Array.from(document.querySelectorAll<HTMLInputElement>('input[name="mode"]')))
  r.addEventListener("change", () => ($<HTMLInputElement>("safe").checked = r.value === "base" && r.checked));
try {
  if (sessionStorage.getItem(LOST_KEY)) {
    sessionStorage.removeItem(LOST_KEY);
    // Said at the top of the card, in the box the saved voyage would have been offered in (Leo).
    $("ss-continue-words").textContent = "Your saved voyage couldn't be opened. The game has been updated since you left, and she would sail differently now. Please set sail on a new one.";
    $("ss-continue-go").hidden = true;
    $("ss-continue-new").hidden = true;
    $("ss-continue").hidden = false;
    $("ss-continue").dataset.lost = "1";
  }
} catch {
  // no storage: nothing to say
}
if (RESUMED) {
  // Your own voyage goes straight back to sea: there's nothing to pick. Any trouble opening it
  // brings the card back with why.
  $("start").hidden = true;
  $("loadtext").textContent = "Sailing back to where you left off…";
  $("loading").hidden = false;
  void challengesReady
    .finally(() => begin())
    .then(() => {
      if (page.ready) return;
      $("loading").hidden = true; // it said why on the card
      $("start").hidden = false;
    });
}
if (THEIRS) {
  $("modes").hidden = true;
  $("boats").hidden = true; // the shared game says which boat
  for (const id of ["launch", "breakdowns", "safe"]) $<HTMLInputElement>(id).disabled = true;
  $("sharedmsg").hidden = false;
  $("sharedmsg").textContent = "Someone shared this game with you: it opens where they left it, with the same weather and luck.";
  $("go").textContent = "Carry on from where they left it";
}
// Play again: same boat, same day, same settings (you know what's coming). Another launch day:
// the same, with the start card open on the launch picker. Kept for one reload in this tab only.
const AGAIN_KEY = "boatsim.helm.again";
function again(sameDay: boolean): void {
  const val = (id: string) => $<HTMLInputElement | HTMLSelectElement>(id).value;
  const chk = (id: string) => $<HTMLInputElement>(id).checked;
  try {
    sessionStorage.setItem(
      AGAIN_KEY,
      JSON.stringify({ launch: sameDay ? val("launch") : null, mode, safe: chk("safe"), breakdowns: chk("breakdowns"), port: val("port"), challenge: val("challenge"), pickDay: !sameDay }),
    );
  } catch {
    /* private mode: a plain reload */
  }
  // Another day means the start card: drop the title's one-click ?sail.
  if (!sameDay && params.has("sail")) {
    const u = new URL(location.href);
    u.searchParams.delete("sail");
    location.replace(u.href);
  } else location.reload();
}
$("again").addEventListener("click", () => (PRACTICE ? void (lastTrial && practiceSpell(lastTrial)) : again(true)));
$("r-follow").addEventListener("click", followRival);
$("r-day").addEventListener("click", () => again(false));
$("r-info").addEventListener("click", () => {
  const t = $("r-caveat");
  t.hidden = !t.hidden;
  $("r-info").setAttribute("aria-expanded", String(!t.hidden));
});
{
  let a: { launch: string | null; mode: Mode; safe: boolean; breakdowns: boolean; port: string; challenge: string; pickDay: boolean } | null = null;
  try {
    a = JSON.parse(sessionStorage.getItem(AGAIN_KEY) ?? "null");
    sessionStorage.removeItem(AGAIN_KEY);
  } catch {
    a = null;
  }
  if (a && !shared) {
    const sel = $<HTMLSelectElement>("launch");
    if (a.launch !== null && Array.from(sel.options).some((o) => o.value === a!.launch)) sel.value = a.launch;
    $<HTMLInputElement>("safe").checked = a.safe;
    $<HTMLInputElement>("breakdowns").checked = a.breakdowns;
    const m = document.querySelector<HTMLInputElement>(`input[name="mode"][value="${CSS.escape(a.mode)}"]`);
    if (m) m.checked = true;
    // The port and challenge pickers fill from files: set them once they're there.
    const later = (id: string, v: string, tries = 40) => {
      const e = $<HTMLSelectElement>(id);
      if (Array.from(e.options).some((o) => o.value === v)) {
        e.value = v;
        e.dispatchEvent(new Event("change"));
      } else if (v && tries > 0) setTimeout(() => later(id, v, tries - 1), 250);
    };
    later("port", a.port);
    later("challenge", a.challenge);
    if (a.pickDay) requestAnimationFrame(() => sel.focus());
  }
}
$<HTMLSelectElement>("challenge").addEventListener("change", () => showChallenge());
for (const w of ["boat", "ghost"] as const)
  $(`w-${w}`).addEventListener("click", () => {
    watch = w;
    $("w-boat").setAttribute("aria-pressed", String(w === "boat"));
    $("w-ghost").setAttribute("aria-pressed", String(w === "ghost"));
    chartDirty = true;
  });
showOrder();
compass.draw();

const landImg = new Image();
/** The land mask, for a call card's map, once loaded. */
let chartLand: LandMask | null = null;
let chartBounds: LandBounds | null = null;
(async () => {
  const [bounds] = await Promise.all([
    fetch("./land.json").then((r) => r.json() as Promise<LandBounds>),
    new Promise<void>((ok, bad) => {
      landImg.onload = () => ok();
      landImg.onerror = () => bad(new Error("land.png"));
      landImg.src = "./land.png";
    }),
  ]);
  chart = new Chart($<HTMLCanvasElement>("chart"), landImg, bounds);
  chartLand = { img: landImg, bounds };
  chart.toFinish = true;
  chartBounds = bounds;
  chart.setWrecks(wreckMarks());
})().catch((e) => console.warn("chart:", e));

/**
 * Base mode: the chart's own boat is what base knows. The reports that reached it
 * (a track) and a faint dashed leg out to its estimate of where the boat is now.
 */
function knownLanes(): { rep: Replay; colours: { main: string; beacon: string; glow: string } }[] | null {
  const st = page.status;
  const r = game.boat;
  const reps = st?.base?.reports;
  if (!r || !st || !reps?.length) return null;
  const t0 = utc(r.start);
  const lane = (pts: { t: string; lat: number; lon: number }[]): Replay => ({
    ...r,
    h: pts.map((p) => (utc(p.t) - t0) / 3600e3),
    lat: pts.map((p) => p.lat),
    lon: pts.map((p) => p.lon),
    iridium_ok: undefined,
    beacon_ok: undefined,
    events: [],
  });
  const out = [{ rep: lane(reps), colours: TRACK.kayak }];
  const est = st.base?.estimate;
  if (est && est.age_h > 0.5) {
    const a = reps[reps.length - 1];
    out.push({
      rep: lane([a, { t: new Date(utc(a.t) + est.age_h * 3600e3).toISOString(), lat: est.lat, lon: est.lon }]),
      colours: { main: "rgba(255,170,100,0.45)", beacon: "rgba(255,170,100,0.45)", glow: "rgba(255,170,100,0.2)" },
    });
  }
  return out;
}

// ---------- cinematic mode and sound ----------
/** What a composed shot needs to know about the page and its boat (the film, and the finish scene). */
const filmHost: CinemaHost = {
  camera,
  controls,
  water: (x, z) => heightAt(live.advance(last), x, z, last),
  yaw: () => smoothYaw ?? 0,
  // The moment on screen: cinematic mode never moves the clock (John, 11 Nov).
  sunEl: () => {
    const r = game.boat;
    // Practice has no voyage: the sun's height from the sky itself (0 made every practice film a sunset).
    if (!r) return (Math.asin(THREE.MathUtils.clamp(atmos.sunDir.y, -1, 1)) * 180) / Math.PI;
    const h = Math.min(hour, lastHour(r));
    const [la, lo] = positionAt(r, h);
    return sunPosition(utc(r.start) + (h + page.force.skyHours) * 3600e3, la, lo).el;
  },
  sunDir: () => atmos.sunDir,
  cloud: () => clouds.cover,
  lampSide: () => {
    if (!model) return 0;
    const z = model.root.worldToLocal(deckLight.getWorldPosition(lampAt)).z; // the boat's +z is to port
    return Math.abs(z) < 0.03 ? 0 : z < 0 ? 1 : -1;
  },
  toggleSound: () => sound.toggle(),
  fade: (sec) => sound.duck(sec),
  length: () => spec.length,
  height: () => (model ? heightOf(model.root, model.root.position.y + spec.cgBelowWaterline) : 0),
  speed: () => film.stw * KN,
  moment: () => filmMoment(),
  caption: () => {
    const name = spec === KAYAK ? (loadMyBoat()?.name ?? "My kayak") : spec.name.replace(/\s*\(.*\)\s*$/, "");
    return game.boat ? `${name} · Day ${Math.floor(hour / 24) + 1}` : name;
  },
};
const cine = new Cinema(filmHost);
// The film frames the boat at controls.target, but sailing by hand the chase camera looks at a point
// well ahead of her: start from the boat herself (Nina, Practice landfall, 15 Nov: she was out of frame).
// The film puts the old target back when it stops.
cine.onStart = () => {
  if (!model) return;
  const p = model.root.getWorldPosition(new THREE.Vector3());
  controls.target.set(p.x, controls.target.y, p.z);
};
const sound = new OceanSound();
/** A knockdown on demand, for the proof frames and tests (the wet look and the deck draining). */
(window as unknown as { __knock: () => void }).__knock = () => moment({ h: hour, kind: "capsize" } as ReplayEvent);
(window as unknown as { __sound: OceanSound }).__sound = sound; // read-only, for the live sound checks (Nina)
filmButtons(cine, sound);
(page as unknown as { cine: Cinema }).cine = cine;
// For the cinema's Heel shot (Iris): heel now, deg (+ over to starboard), and the last
// knockdown's timing in the page clock (boats/ride.ts KnockdownTiming), or null.
Object.assign(page, {
  heel: (): number => ride?.heelDeg(motion.roll) ?? 0,
  knockdown: () => ride?.knockdown ?? null,
  /** Each motor's trail on the water now, 0..1, port first (boats/propwash.ts); empty on a boat with no motors. */
  wash: (): number[] => propWash?.shown.strength ?? [],
  /** Break a motor now, as a logged failure does: "thruster_port" or "thruster_starboard" (for tests and pictures). */
  breakMotor: (part: string): void => {
    page.force.failed.push(part);
    moment({ h: hour, kind: "part_failed", detail: `${part} (forced for a picture)` } as ReplayEvent);
  },
  /** True while the camera is on a knockdown (the cut outside the film). */
  knockCut: (): boolean => !!knockCut,
  /** Throw the boat flat now, as a recorded knockdown does (for tests and pictures). */
  knock: (side?: number): void => {
    moment({ h: hour, kind: "capsize" } as ReplayEvent, side);
  },
});
/** What the frame loop last saw, for the film: speed through the water (m/s) and where. */
const film = { stw: 0, lat: NaN, lon: NaN };

/** What's happening now, for picking the film's sequence (cinema.ts). */
function filmMoment(): Moment {
  const r = game.boat;
  // The clock stops while filming, so a knockdown in the last six hours still counts.
  const recentKnockdown = !!r && r.events.some((e) => e.kind === "capsize" && e.h <= hour + 1e-6 && hour - e.h < 6);
  const p = page.land.place ? PLACES[page.land.place] : undefined;
  let land: Moment["land"] = null;
  if (p && Number.isFinite(film.lat)) {
    const { mx, my } = metresPerDegree(film.lat);
    const x = (p.lon - film.lon) * mx;
    const z = -(p.lat - film.lat) * my;
    if (Math.hypot(x, z) < 40000) land = { bearing: (THREE.MathUtils.radToDeg(Math.atan2(x, -z)) + 360) % 360, name: p.name };
  }
  const sh = page.ships;
  return {
    storm,
    knockdownAgo: clock.getElapsedTime() - kick.t,
    recentKnockdown,
    land,
    ship: sh.nearest < 6000 ? { bearing: sh.bearing, km: sh.nearest / 1000 } : null,
  };
}

// ---------- frame ----------
const clock = new THREE.Clock();
const bowW = new THREE.Vector3();
let last = 0;
let smoothYaw: number | null = null;
let stripAt = -1;
let panelAt = 0;
let storm = 0;
let rigHeave = 0;
const ghostTag = $("ghosttag");
const proj = new THREE.Vector3();
// ---------- points of interest (wrecks, history, ocean facts) ----------
// Your boat's track only: a card pops up as the replayed hours reach it.
let pois: Poi[] = [];

/** Where the wrecks are, for the chart. */
function wreckMarks(): [number, number][] {
  return pois.filter((p) => p.kind === "wreck").map((p) => p.at[0]);
}

/** A wreck right below, seen through clear, calm water by day (pois.ts). */
function showWreck(lat: number, lon: number): void {
  const w = Number.isFinite(lat) ? wreckBelow(pois, lat, lon) : null;
  const calm = 1 - THREE.MathUtils.smoothstep(sea.waveHeight, 0.6, 2.5);
  const k = w ? w.clear * calm * THREE.MathUtils.smoothstep(atmos.sunLight, 0.05, 0.5) : 0;
  if (w) sea.setWreck(w.x, w.z, w.poi.size_m![0], w.poi.size_m![1], w.poi.depth_m!, k);
  else sea.setWreck(0, 0, 1, 1, 0, 0);
  page.wreck = k > 0.01 ? w!.poi.id : "";
}
const poiSeen = new Set<string>();
let poiH = 0;
const poiCards = new PoiCards(document, { compact: true });
loadPois(new URL(params.get("pois") ?? "./pois.json", location.href).href).then((p) => {
  pois = p;
  page.pois.loaded = p.length;
  chart?.setWrecks(wreckMarks());
  resetPois();
});
/** A new or shared game: what the boat already passed counts as seen. */
function resetPois(): void {
  poiSeen.clear();
  poiCards.hide(true);
  poiHeld = [];
  poiDock();
  if (page.ready && game.boat && hour > 0) passes(game.boat, 0, hour - 1e-6, pois, poiSeen);
  poiH = hour;
}
/** The first half minute of a voyage is for the boat and the sea: a history card reached
 *  then waits in a small tab at the right edge until you open it (Elena, 12 Nov: Cape Henry
 *  opened on top of the boat in the first seconds). Cards after that open as before. */
const POI_QUIET_MS = 30_000;
let sailedAt = -Infinity;
let poiHeld: { p: Parameters<PoiCards["add"]>[0]; when: string }[] = [];
function poiDock(): void {
  let tab = document.getElementById("poidock") as HTMLButtonElement | null;
  if (!poiHeld.length) {
    tab?.remove();
    return;
  }
  if (!tab) {
    tab = document.createElement("button");
    tab.id = "poidock";
    tab.title = "Open the history notes you've passed";
    Object.assign(tab.style, {
      position: "fixed", right: "0", top: "50%", transform: "translateY(-50%)", zIndex: "6", padding: "10px 8px",
      borderRadius: "10px 0 0 10px", borderRight: "none", writingMode: "vertical-rl", font: "600 12px system-ui, sans-serif",
    });
    tab.addEventListener("click", () => {
      const held = poiHeld;
      poiHeld = [];
      poiDock();
      for (const h of held) poiCards.add(h.p, h.when);
    });
    document.body.appendChild(tab);
  }
  tab.textContent = poiHeld.length === 1 ? "History nearby" : `History nearby (${poiHeld.length})`;
}
function poisReached(): void {
  if (!page.ready || !game.boat || !pois.length || hour < poiH) return;
  const ps = passes(game.boat, poiH, hour, pois, poiSeen);
  poiH = hour;
  const quiet = performance.now() - sailedAt < POI_QUIET_MS;
  for (const p of ps) {
    const when = `Day ${(p.h / 24).toFixed(1)}`;
    if (quiet) poiHeld.push({ p, when });
    else poiCards.add(p, when);
  }
  if (quiet && ps.length) poiDock();
  page.pois.shown.push(...ps.map((x) => x.poi.id));
}

/** Land near the boat: load it, keep it in place, and reach the view out to it (gently, over a few seconds). */
function updateLand(t: number, dt: number, lat: number, lon: number, sunEl: number, hs: number, wu: number, wv: number, comps?: WaveComponent[]): void {
  if (!land) return;
  // The buoys off Annapolis float on the same sea as the boat.
  const seaAt = comps?.length ? (x: number, z: number) => heightAt(comps, x, z, t) : undefined;
  land.update(lat, lon, t, { haze: atmos.fog.color, light: atmos.ambient, sunEl, hs, storm, wu, wv, sea: seaAt });
  page.land = land.shown;
  const want = land.active ? LAND_HORIZON : HORIZON;
  if (want > sea.horizon) sea.setHorizon(want);
  reach += (want - reach) * Math.min(1, dt * 0.6);
  if (Math.abs(want - reach) < 50) reach = want;
  if (!land.active && reach === HORIZON) sea.setHorizon(HORIZON);
  page.reach = reach;
  if (reach !== atmos.horizon) atmos.setHorizon(reach);
  const far = Math.max(12000, reach * 3);
  if (far !== camera.far) {
    camera.far = far;
    camera.updateProjectionMatrix();
  }
  $("osm").hidden = !/OpenStreetMap|Overture/.test(land.credit);
  const credit = $("landcredit");
  const text = land.credit;
  if (credit.dataset.text !== text) {
    credit.dataset.text = text;
    credit.textContent = text ? `${text} · ` : "";
  }
}

// ---------- your order on the water, and the boat on a third (Leo's plan, items 1 and 4) ----------
/** A faint orange line ahead of the boat along your order, lying on the waves, so you see where
 * you're steering with the drawer shut. */
const DASHES = 6;
const orderGeo = new THREE.BufferGeometry();
orderGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((DASHES * 4 + 3) * 3), 3));
{
  // Dashes that fade out along the way, then a small arrowhead: alpha in the vertex colours.
  const n = DASHES * 4 + 3;
  const col = new Float32Array(n * 4);
  const idx: number[] = [];
  for (let d = 0; d < DASHES; d++) {
    const a = 1 - (0.75 * d) / DASHES;
    for (let k = 0; k < 4; k++) col.set([1, 0.5, 0.15, a], (d * 4 + k) * 4);
    const o = d * 4;
    idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  }
  for (let k = 0; k < 3; k++) col.set([1, 0.5, 0.15, 0.3], (DASHES * 4 + k) * 4);
  idx.push(DASHES * 4, DASHES * 4 + 1, DASHES * 4 + 2);
  orderGeo.setAttribute("color", new THREE.BufferAttribute(col, 4));
  orderGeo.setIndex(idx);
}
const orderLine = new THREE.Mesh(orderGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, fog: false })); // a hint, not road paint (Ines, Rosa)
orderLine.frustumCulled = false;
orderLine.visible = false;
orderLine.renderOrder = 11; // over the sea, like the wake
scene.add(orderLine);
/** Your order on the water (Elena, 12 Nov): a short, faint dashed arrow 30 to 60 m ahead of the
 * bow that fades out, dimmer at night. Not a beam to the horizon. */
function showOrderLine(hdg: number, comps: Parameters<typeof heightAt>[0], t: number): void {
  const s = page.status;
  const on = page.ready && !SPECTATE && !!s && !s.over && !wheel.on && !cine.on && !arrival && !document.body.classList.contains("bare") && !document.body.classList.contains("goal");
  orderLine.visible = on; // not under the goal card: the opening frame is the boat and the sea (Ines)
  if (!on || !s) return;
  const to =
    typeof order === "number"
      ? order
      : order === "finish"
        ? bearing([s.boat.lat, s.boat.lon], (game.boat?.course.target ?? [39.5, -13.5]) as [number, number])
        : hdg;
  const a = THREE.MathUtils.degToRad(to);
  const dx = Math.sin(a);
  const dz = -Math.cos(a);
  const half = Math.max(0.06, spec.length * 0.008);
  const from = spec.length * 0.8;
  const len = THREE.MathUtils.clamp(spec.length * 5, 30, 60);
  const step = len / (DASHES + 0.5);
  const dash = step * 0.55;
  const pos = orderGeo.getAttribute("position") as THREE.BufferAttribute;
  const put = (i: number, d: number, side: number) => {
    const x = dx * d + dz * side;
    const z = dz * d - dx * side;
    pos.setXYZ(i, x, heightAt(comps, x, z, t) + 0.08, z);
  };
  for (let k = 0; k < DASHES; k++) {
    const d0 = from + k * step;
    put(k * 4, d0, -half);
    put(k * 4 + 1, d0, half);
    put(k * 4 + 2, d0 + dash, -half);
    put(k * 4 + 3, d0 + dash, half);
  }
  const tip = from + DASHES * step + step * 0.6;
  put(DASHES * 4, tip - step * 0.5, -half * 4);
  put(DASHES * 4 + 1, tip - step * 0.5, half * 4);
  put(DASHES * 4 + 2, tip, 0);
  pos.needsUpdate = true;
  (orderLine.material as THREE.MeshBasicMaterial).opacity = 0.06 + 0.4 * THREE.MathUtils.smoothstep(atmos.ambient, 0.2, 0.8);
}

/** The default view keeps the boat on the lower third, with room ahead of the bow and clear
 * of the strip: the lens slides, the orbit doesn't (so dragging still turns about the boat). */
const third = { x: 0, y: 0 };
const ahead = new THREE.Vector3();
const here0 = new THREE.Vector3();
/** Her fade-in behind the card: each material's own opacity and transparency, put back when it's done. */
const FADE_S = 0.25;
let fadedRoot: THREE.Object3D | null = null;
let fade: { at: number; mats: Map<THREE.Material, { opacity: number; transparent: boolean }> } | null = null;
function materialsOf(o: THREE.Object3D): THREE.Material[] {
  const m = (o as THREE.Mesh).material;
  return (m ? (Array.isArray(m) ? m : [m]) : []).filter((x) => !x.transparent);
}
function startFade(root: THREE.Object3D): void {
  endFade();
  const mats = new Map<THREE.Material, { opacity: number; transparent: boolean }>();
  root.traverse((o) => {
    for (const x of materialsOf(o)) if (!mats.has(x)) mats.set(x, { opacity: x.opacity, transparent: x.transparent });
  });
  for (const x of mats.keys()) {
    x.transparent = true;
    x.opacity = 0;
    x.needsUpdate = true; // the see-through programs, built behind the card with hers
  }
  fade = { at: clock.getElapsedTime(), mats };
}
function endFade(): void {
  if (!fade) return;
  for (const [x, was] of fade.mats) {
    x.opacity = was.opacity;
    x.transparent = was.transparent;
    x.needsUpdate = true;
  }
  fade = null;
}
function fadeIn(): void {
  if (!fade) return;
  const k = (clock.getElapsedTime() - fade.at) / FADE_S;
  if (k >= 1) return endFade();
  for (const [x, was] of fade.mats) x.opacity = was.opacity * Math.max(0, k);
}
/** Behind the Set sail card, never a stand-in (Elena): the drawn-in-code boat stays hidden, an empty
 *  sea, until her real model has loaded (useBoat and loadDetailedModels rebuild her then). At sea she
 *  always shows. */
function hideStandIn(): void {
  if (!model) return;
  const card = !page.ready && !$("start").hidden;
  const real = isStock(spec.key) ? hasDetailedStock(spec.key) : spec === KAYAK ? hasDetailedKayak() : spec === RANDOLPH ? hasDetailedRandolph() || randolphSettled() : true;
  const show = (!card || (real && boatWarm())) && !boatGone;
  fadeIn();
  // Behind the card she fades in over a quarter second, not a pop (Elena, #596). Once per boat: a new
  // model can arrive already shown, so this goes by her, not by the visible flag.
  if (show && card && parallel && fadedRoot !== model.root) {
    fadedRoot = model.root;
    startFade(model.root);
  }
  page.boatShown = show;
  if (model.root.visible === show) return;
  model.root.visible = show;
  if (wake) wake.points.visible = show;
  if (propWash) propWash.mesh.visible = show;
  if (contact) contact.collar.visible = contact.spray.visible = show && !model.twinHull && spec !== RANDOLPH;
}
/**
 * The sheet on the strip while sailing on a phone: a "Your call" card when one is up (the open orders
 * step aside for it), else the open orders. Both are fixed, so they have no offsetParent to test.
 */
function phoneSheet(): HTMLElement | null {
  if (window.innerWidth >= 700) return null;
  const shown = (o: HTMLElement | null) => {
    if (!o) return false;
    const cs = getComputedStyle(o);
    return cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0;
  };
  const call = document.getElementById("decide");
  if (call && !call.hidden && shown(call)) return call;
  const o = document.getElementById("orders");
  return o && o.classList.contains("open") && shown(o) ? o : null;
}
/** On a phone, the band of sea above the card or sheet at the bottom: from the bar's foot to the card's top (px). */
function phoneBand(): { top: number; bottom: number } {
  const top = document.getElementById("topbar")?.getBoundingClientRect().bottom ?? 40;
  // The Set sail card, or the results card (which sits at the bottom on a phone too).
  const card = [document.getElementById("ss-card"), document.querySelector<HTMLElement>("#result .rc"), phoneSheet()].find((c) => c && (c.offsetParent || c.id === "orders" || c.id === "decide"));
  const bottom = card ? card.getBoundingClientRect().top : window.innerHeight * 0.45;
  return { top, bottom };
}
function frameBoat(dt: number): void {
  hideStandIn();
  const want = page.ready && !wheel.on && !cine.on && !arrival && !page.card && !knockCut; // the knockdown cut composes its own frame
  // Before the game is ready too (the start card, the one-click loading view): the boat on a third,
  // the horizon lower, never dead centre (Ines).
  const waiting = !page.ready && !PRACTICE && !wheel.on && !cine.on && page.scene !== "arrival"; // the finish scene composes its own frame
  let tx = 0;
  let ty = 0;
  if (want && smoothYaw !== null) {
    here0.set(0, 0, 0).project(camera);
    ahead.set(Math.cos(smoothYaw) * 20, 0, -Math.sin(smoothYaw) * 20).project(camera);
    const side = ahead.x - here0.x; // + when the bow points right on screen
    // A boat that already fills much of the frame (zoomed in, or a big yacht) stays nearer the
    // middle, so the strip never covers its hull.
    // How much of the frame's height the boat takes (a hull stands about a third of its length tall, mast aside).
    const fill = (spec.length * 0.35) / (2 * camera.position.distanceTo(controls.target) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const room = THREE.MathUtils.clamp((0.45 - fill) / 0.25, 0, 1);
    // On a narrow window (a phone held upright) the boat already spans much of the width: sliding her aside
    // pushed her off the edge and under the "History nearby" tab. There she stays whole, near the middle.
    const across = spec.length / (2 * camera.position.distanceTo(controls.target) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    const roomX = slideRoom(across);
    tx = Math.abs(side) > 0.02 && ahead.z < 1 ? Math.sign(side) * 0.14 * room * roomX : 0;
    // A call's card on the right third: the boat goes to the left third, the sea she's choosing about beyond her.
    if (!$("decide").hidden && $("decide").classList.contains("withmap")) tx = 0.17 * room;
    ty = -0.1 * room;
  } else if (waiting) {
    // The boat at about two-thirds across, her bow into the open water on the left (Ines: 64-67%).
    here0.set(0, 0, 0).project(camera);
    tx = THREE.MathUtils.clamp((here0.x + 1) / 2 + third.x - 0.66, -0.4, 0.4);
    ty = -0.1;
  } else if ((page.card || (PRACTICE && !$("result").hidden)) && !arrival && !wheel.on && !cine.on && window.innerWidth > 900) {
    // The results card sits on the left two-thirds: the boat's last moment on the right third (Leo, Elena).
    here0.set(0, 0, 0).project(camera);
    tx = THREE.MathUtils.clamp((here0.x + 1) / 2 + third.x - 0.82, -0.4, 0.4);
    ty = -0.04;
  }
  // Behind the Set sail card (Elena, Ines): her boat in the right two thirds beside the card, clear
  // of its glass; on a phone, where the card fills the width at the bottom, in the band under the bar.
  // The results card on a phone keeps the same rule: the boat whole in the band above it (Elena).
  // At the finish too: on a phone the card covers the arrival's view, so she sits in the band above it.
  const phoneResults = !$("result").hidden && window.innerWidth < 700 && !wheel.on && !cine.on;
  // Sailing on a phone with the orders or a "Your call" open as a sheet on the strip: the same band rule,
  // the boat whole above the sheet (Elena).
  const phoneOrders = page.ready && $("result").hidden && window.innerWidth < 700 && !wheel.on && !cine.on && !!phoneSheet();
  if (page.scene !== "arrival" && ((!page.ready && !$("start").hidden) || phoneResults || phoneOrders)) {
    // Her waterline, where she is: the world's middle on the crossing, off Annapolis on a practice page.
    here0.set(controls.target.x, 0, controls.target.z).project(camera); // includes the lens's current slide, so this settles on the target
    const phone = window.innerWidth < 700;
    tx = THREE.MathUtils.clamp(third.x + (here0.x * 0.5 + 0.5 - (phone ? 0.5 : 0.68)), -0.4, 0.4);
    // A yacht's mast stands tall above her waterline: set her lower in the band so the masthead clears the bar.
    // On a phone the band is from the bar to the card's top (taller cards, e.g. practice's course line, leave less).
    const band = phoneBand();
    // A card on a phone (Set sail, or the results) is tall and leaves a short band: step the camera back until
    // she fits it (her hull, or a yacht's mast, at most about 60% of the band's height and 80% of the width).
    if (phone) {
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const tall = spec.length > 5 ? spec.length * 1.3 : spec.length * 0.45;
      const need = Math.max((tall * window.innerHeight) / (0.6 * Math.max(band.bottom - band.top, 60)), spec.length / 0.8 / camera.aspect) / (2 * tan);
      const off = camera.position.clone().sub(controls.target);
      const d = off.length();
      if (d > 0.01 && d < need * 0.98) camera.position.copy(controls.target).add(off.multiplyScalar((d + (need - d) * Math.min(1, dt * 2)) / d));
    }
    // One rule for every boat and every card height (a saved voyage's line, a race row, practice's course line make the
    // card taller): her waterline sits a set way down the band, so she is whole inside it with air between her and the card.
    const at = !phone ? 0.5 : bandLine(band.top, band.bottom, spec.length > 5) / window.innerHeight;
    // A phone's band can be short (a storm call's card fills the lower 80%): her waterline then sits near the
    // top, and a slide capped at 0.4 left her hull tucked under the card's edge (Elena). Up to half a screen there.
    const cap = phone ? 0.5 : 0.4;
    ty = THREE.MathUtils.clamp(third.y + (0.5 - here0.y * 0.5 - at), -cap, cap);
  }
  // The finish scene is a cut to its own composed frame: no slide left over from the view before it
  // (it eased out over the first seconds, so the horizon sank and the banner's measured spot was off).
  if (page.scene === "arrival") third.x = third.y = 0;
  const k = Math.min(1, dt * 1.2);
  third.x += (tx - third.x) * k;
  third.y += (ty - third.y) * k;
  const W = window.innerWidth;
  const H = window.innerHeight;
  if (Math.abs(third.x) < 1e-3 && Math.abs(third.y) < 1e-3) {
    if (camera.view?.enabled) camera.clearViewOffset();
  } else camera.setViewOffset(W, H, third.x * W, third.y * H, W, H);
}

/** Turn the camera to look the given compass bearing past the boat, keeping its distance. */
function aimAt(bearing: number): void {
  const a = THREE.MathUtils.degToRad(bearing);
  const off = camera.position.clone().sub(controls.target);
  const flat = Math.hypot(off.x, off.z);
  off.x = -Math.sin(a) * flat;
  off.z = Math.cos(a) * flat;
  camera.position.copy(controls.target).add(off);
}

// Build the sailing view's shaders while the Set sail card is up (M1 start-up profile):
// the first sailing frames otherwise build about a dozen at once (the boat again for the
// calm-water reflection, which draws into its own picture), and the page waits for each.
// A few per frame (speed list, 14 Nov): all at once was one frozen frame of 6.6 s on software drawing,
// with the card deaf to clicks. Her boat goes first and stays hidden (an empty sea behind the card, as
// for a stand-in) until her shaders are built, so her first drawn frame no longer builds them all at once
// (a 3.6 s freeze there). Each frame builds what fits in WARM_MS; a real graphics card finishes in a frame or two.
const WARM_MS = 40;
/** Her own parts get longer per frame, so she isn't kept off screen for long on a slow machine. */
const WARM_BOAT_MS = 200;
let warmed = false;
/** What's left to build: each part for the screen, and again for the calm-water reflection's picture if it's in it. */
let warmQueue: { o: THREE.Object3D; mirror: boolean; seeThrough?: boolean }[] | null = null;
/** The boat whose shaders are being built first, and how many of her parts are still to build. */
let warmRoot: THREE.Object3D | null = null;
let warmRootLeft = 0;
/** Her programs, which the graphics driver may still be building in the background (parallel compiling). */
let warmRootPrograms: { isReady(): boolean }[] = [];
const warmedRoots = new WeakSet<THREE.Object3D>();
const parallel = renderer.extensions.has("KHR_parallel_shader_compile");
// The card answers first (Omar's speed list, 14 Nov: on the playtest runner a click on the card waited
// 0.5 to 1 s behind the warm-up, which reads a pixel back after each forced first draw, 0.1 to 0.5 s each
// there). No warm-up in a frame just after a press or a key, or while one is waiting to be handled. (One
// forced draw per frame at most made the warm-up 6 times longer on a fast machine, 7 to 40 s, and no
// shorter per frame where each draw is slow: the time budget already stops after the first.)
let lastInput = -Infinity;
for (const ev of ["pointerdown", "keydown", "wheel", "touchstart"]) addEventListener(ev, () => (lastInput = performance.now()), { capture: true, passive: true });
function inputWaiting(): boolean {
  const s = (navigator as Navigator & { scheduling?: { isInputPending?: () => boolean } }).scheduling;
  return performance.now() - lastInput < 300 || !!s?.isInputPending?.();
}
function drawables(root: THREE.Object3D, out: { o: THREE.Object3D; mirror: boolean }[]): void {
  root.traverse((o) => {
    const r = o as THREE.Mesh;
    // A light inside the object would be counted twice (once from the scene), building the wrong program:
    // those few build on their first draw, as before.
    if (!(r.isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite) || !r.material) return;
    let lit = false;
    o.traverse((c) => {
      if ((c as THREE.Light).isLight) lit = true;
    });
    if (lit) return;
    out.push({ o, mirror: false });
    // The reflection draws only what's on its layer: building the sea's or the clouds' shaders for it was
    // about 3 s each on software drawing, for programs never used.
    if (o.layers.isEnabled(MIRROR_LAYER)) out.push({ o, mirror: true });
  });
}
/** Behind the Set sail card her boat waits for her shaders (see warmShaders). */
function boatWarm(): boolean {
  return !model || warmedRoots.has(model.root) || !warmWanted();
}
function warmWanted(): boolean {
  return modelsIn && page.frames >= 3 && !page.ready && !$("start").hidden;
}
function warmShaders(): void {
  if (!warmQueue) {
    warmQueue = [];
    drawables(scene, warmQueue);
  }
  if (model && warmRoot !== model.root && !warmedRoots.has(model.root)) {
    const mine: { o: THREE.Object3D; mirror: boolean; seeThrough?: boolean }[] = [];
    drawables(model.root, mine);
    // Her fade-in draws her see-through for a quarter second, which three builds as other programs. Only where the
    // driver builds in the background: on software drawing they'd cost seconds more, and there she simply appears.
    if (parallel) for (const x of mine.filter((x) => !x.mirror)) mine.push({ o: x.o, mirror: false, seeThrough: true });
    // What appears with her: her wake, the prop's wash, the water at her hull.
    for (const o of [wake?.points, propWash?.mesh, contact?.collar, contact?.spray]) if (o) drawables(o, mine);
    warmQueue.unshift(...mine);
    warmRoot = model.root;
    warmRootLeft = mine.length;
    warmRootPrograms = [];
  }
  // A press or a key just now: this frame is the card's.
  if (!parallel && inputWaiting()) return;
  const start = performance.now();
  const boatStep = warmRootLeft > 0;
  const until = start + (boatStep ? WARM_BOAT_MS : WARM_MS);
  const prev = renderer.getRenderTarget();
  // Built as she'll be drawn: shown, so her lamp counts among the lights as it will at sea.
  const shown = model?.root.visible ?? true;
  if (model) model.root.visible = true;
  try {
    while (warmQueue.length && performance.now() < until) {
      // Her last part built in this step: back to the short step. (Only within that step: with parallel compiling
      // she can wait on the driver for frames, and the rest of the queue carries on meanwhile; Lena, #596.)
      if (boatStep && warmRootLeft === 0 && performance.now() > start + WARM_MS) break;
      const { o, mirror: inMirror, seeThrough } = warmQueue.shift()!;
      renderer.setRenderTarget(inMirror ? mirror.target : prev);
      const mats = seeThrough ? materialsOf(o) : [];
      for (const x of mats) x.transparent = true;
      const built = renderer.compile(o, camera, scene);
      for (const x of mats) {
        x.transparent = false;
        x.needsUpdate = true; // back to her solid program on the next draw, not the see-through one just built
      }
      renderer.setRenderTarget(prev);
      // Without parallel compiling the driver only queues the work and it lands, all of it, on the next
      // drawn frame: finishing each program here keeps that frame light and the budget honest. With it
      // (most real graphics cards) the driver builds them in the background while the card is up.
      for (const m of built)
        for (const pr of (renderer.properties.get(m) as { programs?: Map<string, { getUniforms(): unknown; isReady(): boolean }> }).programs?.values() ?? []) {
          if (!parallel) pr.getUniforms();
          else if (warmRootLeft > 0) warmRootPrograms.push(pr);
        }
      // And without it, draw it once too (into a corner, alone): the driver sets each shader up for
      // drawing on its first use, which was most of the 4 to 10 s wait after Set sail (rank 12).
      if (warmRootLeft > 0) warmRootLeft--;
      if (!parallel && !seeThrough) drawEach(renderer, scene, camera, [o], inMirror ? mirror.target : prev);
      // A press came in meanwhile: the rest waits for the next frame (the step's time budget already
      // stops after the first forced draw where each one is slow).
      if (!parallel && inputWaiting()) break;
    }
  } catch {
    /* only a head start: the first sailing frame builds whatever is missing */
    warmQueue.length = 0;
    warmRootLeft = 0;
    warmRootPrograms = [];
  } finally {
    renderer.setRenderTarget(prev);
    if (model) model.root.visible = shown;
  }
  // Shown once her programs are ready, so her first frame doesn't wait on the driver.
  if (warmRoot && warmRootLeft === 0 && warmRootPrograms.every((pr) => pr.isReady())) warmedRoots.add(warmRoot);
  if (!warmQueue.length) warmed = true;
}
/** Fade the title's picture out over the helm's first frames, then take it away. */
function fadeStill(): void {
  const still = document.getElementById("still");
  if (!still) return;
  if (!still.classList.contains("on")) return still.remove();
  $("app").after(still);
  requestAnimationFrame(() => still.classList.add("gone"));
  const done = () => still.remove();
  still.addEventListener("transitionend", done, { once: true });
  setTimeout(done, 1500); // a tab in the background runs no transition
}
// Drawing starts once the shaders are built, after the page has painted (warmup.ts).
startWhenBuilt(renderer, scene, camera, () => renderer.setAnimationLoop(() => {
  if ((!warmed || !boatWarm()) && warmWanted()) warmShaders();
  page.warmed = warmed && modelsIn && (!model || warmedRoots.has(model.root));
  const t = clock.getElapsedTime();
  // Only drawing is timed: not a hidden tab, and not while the simulator's results are being taken in (Kai).
  if (judging && !document.hidden && !page.busy) {
    // Unclamped frame time: the judge wants the real one.
    const v = judge.tick((t - last) * 1000);
    if (v !== "wait") {
      judging = false;
      qstat.median = Math.round(judge.median() * 10) / 10;
      qstat.typical = Math.round(judge.typical() * 10) / 10;
      qstat.frames = judge.frames;
      // Too slow for Medium: Low, once, while the goal card still covers the switch. Never up.
      if (v === "slow" && qstat.source === "auto" && qstat.level !== "low") {
        qstat.stepped = true;
        qstat.steppedBy = "goal";
        applyLevel("low");
      }
    }
  }
  // Timed only once her shaders are built, never while the goal card's judge is timing, the tab is
  // hidden or the simulator's results are coming in.
  const watchOn = qstat.source === "auto" && !qstat.stepped && qstat.level !== "low" && !judging && page.warmed && !document.hidden && !page.busy && !dock && !landing; // not on the harbour: the town is heavier than the sea she will sail
  if (slowWatch.tick(t * 1000, watchOn)) {
    qstat.stepped = true;
    qstat.steppedBy = "later";
    applyLevel("low");
    note("Picture set to Low: this computer was drawing slowly. Press K to pick another.", "Picture", TONE_COLOUR.info);
  }
  qstat.watchTypical = slowWatch.typical;
  const dt = Math.min(t - last, 0.1);
  last = t;
  // Play the hours just sailed: about 2.5 s a day, at most 6 s.
  if (page.ready && pending.length) applyPending();
  if (page.ready && game.boat) newEvents();
  if (axes.heading.held || axes.power.held) {
    if (page.ready && !page.status?.over && !busy) {
      axes.heading.tick(performance.now());
      axes.power.tick(performance.now());
    } else releaseKeys();
  }
  if (tickClock(dt)) {
    // the clock moved the picture on
  } else if (cine.on) {
    // The film holds the picture where it is (John, 11 Nov: cinematic mode never moves the clock). A stop's
    // play-on to its moment, or a skip's hours, used to carry on under the film: a night film turned to day in 8 s.
  } else if (drainRate > 0 && hour < shownTo) {
    hour = drainStep(drainRate, dt, hour, shownTo, slowNow(t), foresee?.from);
    if (hour >= shownTo) drainRate = 0;
  } else if (hopPlay && hour < shownTo) {
    const span = Math.max(shownTo - hour, 1);
    const rate = Math.max(span / Math.min(6, 0.6 + (2.5 * span) / 24), 6); // hours per second
    hour = Math.min(shownTo, hour + dt * (slowNow(t) ? 1 : rate));
    if (hour >= shownTo) hopPlay = false;
  }
  // Paused with the picture at the end of the track: show what's left (#353). A stop's
  // status can sit just after the last track hour, so the hour test above never reaches it.
  if (page.ready && pending.length && clockIdle() && drainRate === 0 && !hopPlay && hour >= shownTo - 1e-6)
    applyPending(true);
  runDue();
  if (finishing && hour >= shownTo - 1e-6 && !inFlight) {
    finishing = false;
    if (SPECTATE) setRate(0); // the picture is at the last row: now the bar goes
    applyPending(true);
    newEvents();
    void finish().catch(fail);
  }
  poisReached();
  // At the dock and on the way out the picture is the harbour, whatever the simulator already holds.
  const r = dock || landing ? null : rep(); // in a harbour the wind, lean and rain of the open sea's last hour have no place
  if (dock) {
    dock.advance(dt);
    page.dock = dock.castOff ? "leaving" : "tied";
    if (!dock.castOff) document.body.classList.add("docked");
  }
  if (landing) {
    landing.advance(dt);
    page.landingAt = [landing.state.lat, landing.state.lon];
  }
  const dockNow = (landing ?? dock)?.state ?? null;
  const h = r ? Math.min(hour, lastHour(r)) : 0;
  // The sea: the deployed wind sea and swells for this hour and place when there
  // are any; else the replay's one combined sea. Before the start, the chosen
  // launch's first hour at the drop point, so the sea behind the start card is
  // the one you'll sail into (not a stock 0.8 m).
  const pre = !r && !PRACTICE ? launchTime() : null;
  const at: [Date, number, number] | null = r && r.h.length
    ? [new Date(utc(r.start) + h * 3600e3), ...positionAt(r, h)]
    : pre ? [pre, SPOT?.[0] ?? DROP[0], SPOT?.[1] ?? DROP[1]] : null;
  let sys: Systems | null = at ? seaFeed.at(at[0], at[1], at[2]) : null;
  if (page.force.hs >= 0) {
    // Forced for pictures: one wind sea of that height, running with the (forced) wind.
    const fw = r ? [valueAt(r, r.wind_u, h) ?? 0, valueAt(r, r.wind_v, h) ?? 0] : [0, -1];
    sys = { ws: forcedSea(page.force.hs, fw[0], fw[1]), s1: null, s2: null } as Systems;
  } else if (dock || landing) sys = { ws: { hs: DOCK_SEA.hs, tp: DOCK_SEA.tp, dirFrom: 250 }, s1: null, s2: null } as Systems; // the harbour's small chop, not the drop point's swell
  let hs: number;
  let tp: number;
  if (sys && (sys.ws || sys.s1 || sys.s2)) {
    live.setSystems(sys.ws, sys.s1, sys.s2);
    hs = Math.max(Math.hypot(sys.ws?.hs ?? 0, sys.s1?.hs ?? 0, sys.s2?.hs ?? 0), 0.05);
    const big = [sys.ws, sys.s1, sys.s2].reduce((a, b) => ((b?.hs ?? 0) > (a?.hs ?? 0) ? b : a));
    tp = big?.tp ?? 6;
  } else {
    hs = r ? Math.max(valueAt(r, r.hs, h) ?? 0.4, 0.05) : 0.8;
    tp = r ? Math.max(valueAt(r, r.tp, h) ?? 3 + 2.5 * Math.sqrt(hs), 2) : 6;
    const from = r ? angleAt(r, r.wave_dir, h) ?? 270 : 270;
    live.setSeaState(hs, tp, from);
  }
  sea.setWindSea(sys?.ws ?? null);
  // Before the start the files hold no wind: the wind that would raise that wind
  // sea when fully developed (Pierson-Moskowitz, Hs = 0.0246 U^2; GUESS, it is
  // usually a little stronger), blowing the way the wind sea runs.
  const preWind = pre && sys?.ws ? Math.min(Math.sqrt(sys.ws.hs / 0.0246), 30) : 0;
  const preTo = sys?.ws ? THREE.MathUtils.degToRad(sys.ws.dirFrom + 180) : 0;
  // The boat sails through the water: the water flows past it (it stays at the
  // origin), at last frame's speed and heading, in real time whatever the warp.
  if (smoothYaw !== null && flowStw > 0) {
    const fx = flowStw * dt * Math.cos(smoothYaw);
    const fz = -flowStw * dt * Math.sin(smoothYaw);
    live.flow(fx, fz);
    sea.flow(fx, fz);
  }
  const comps = live.advance(t);
  let wu = r ? valueAt(r, r.wind_u, h) ?? 0 : preWind ? preWind * Math.sin(preTo) : practiceWind?.u ?? 3;
  let wv = r ? valueAt(r, r.wind_v, h) ?? 0 : preWind ? preWind * Math.cos(preTo) : practiceWind?.v ?? 0;
  if (page.force.wind >= 0) {
    const w = Math.hypot(wu, wv);
    [wu, wv] = w > 0.01 ? [(wu * page.force.wind) / w, (wv * page.force.wind) / w] : [0, -page.force.wind];
  }
  sea.setSea(hs, Math.hypot(wu, wv), new THREE.Vector2(wu, -wv));
  sea.update(comps, t);
  // At the wheel, the bow, lean and speed are the player's (src/helm/wheel.ts).
  wheelNow = wheel.on ? wheel.frame(dt) : null;
  if (wheelNow) wheelLast = { x: wheelNow.x, y: wheelNow.y };
  const hdg = wheelNow ? wheelNow.heading : dockNow ? dockNow.heading : r ? angleAt(r, r.heading, h) ?? 90 : 90;
  const yaw = THREE.MathUtils.degToRad(90 - hdg);
  if (smoothYaw === null) smoothYaw = yaw;
  const dyaw = Math.atan2(Math.sin(yaw - smoothYaw), Math.cos(yaw - smoothYaw));
  const step = dyaw * Math.min(1, dt * (wheelNow ? 12 : 2.5));
  smoothYaw += step;
  place.yaw = smoothYaw;
  motion.pose.yaw = smoothYaw;
  const off = camera.position.clone().sub(controls.target);
  off.applyAxisAngle(new THREE.Vector3(0, 1, 0), step);
  if (dock) dockTurn += step;
  // A call coming: ease round (about 2 s) to look at the problem past the boat. Reduced motion: no turn.
  if (foresee?.look != null && hour >= foresee.from && !stillCamera && !wheel.on && !cine.on) {
    const cur = Math.atan2(-off.x, off.z);
    const want = THREE.MathUtils.degToRad(foresee.look);
    off.applyAxisAngle(new THREE.Vector3(0, 1, 0), -Math.atan2(Math.sin(want - cur), Math.cos(want - cur)) * Math.min(1, dt * 1.2));
  }
  camera.position.copy(controls.target).add(off);
  // A sailing yacht leans on its sails (the replay's heel); the waves rock it about that.
  // Turned over for good (a dinghy or cat with nobody to right it): over she goes, the way she was
  // leaning, and floats upside down, as on the voyage page (not upright beside the ending card).
  const over = !wheelNow && !!r && stayedOver(r, h);
  motion.heel = over ? 0 : wheelNow ? rollFromWheel(wheelNow.heelDeg) : r?.heel ? THREE.MathUtils.degToRad(valueAt(r, r.heel, h) ?? 0) : 0;
  if (over && !motion.capsized) motion.capsized = motion.roll < 0 ? -1 : 1;
  if (!over) motion.capsized = 0;
  motion.advance(comps, t);
  const stw = wheelNow ? wheelNow.speedMs : dockNow ? dockNow.stw : r ? Math.max(valueAt(r, r.stw, h) ?? 0, 0) : 0;
  flowStw = stw;
  film.stw = stw;
  if (model) {
    ride?.update((x, z) => sea.detailHeightAt(x, z), place, dt, t);
    model.root.position.set(0, motion.heave + (ride?.heave ?? 0) - (contact?.sink ?? 0) - spec.cgBelowWaterline, 0);
    model.root.rotation.set(motion.roll + (ride?.roll ?? 0), smoothYaw, motion.pitch + (ride?.pitch ?? 0), "YZX");
    model.root.updateMatrixWorld();
    deckLamp.getWorldPosition(deckLight.position);
    deckLight.intensity = shownInScene(deckLamp) ? DECK_CD * NAV_NIGHT.value * (deckYacht ? 1 : Math.max(1, spec.length / KAYAK.length) ** 2) : 0;
    if (contact) {
      bowW.set(contact.bow[0], spec.cgBelowWaterline, contact.bow[1]);
      model.root.localToWorld(bowW);
      contact.update(comps, t, place, hs, { speed: stw, bowClearance: bowW.y - heightAt(comps, bowW.x, bowW.z, t), light: atmos.foamLight, wind: [wu, -wv] });
      deckLight.getWorldPosition(lampW);
      FOAM_LAMP_UNIFORMS.uFoamLamp.value.set(lampW.x, lampW.y, lampW.z, FOAM_AT_NIGHT * NAV_NIGHT.value);
      FOAM_LAMP_UNIFORMS.uFoamLampR.value = 1.5 * Math.max(1, spec.length / KAYAK.length);
    }
    if (drain) {
      if (t >= pourAt) {
        pourAt = Infinity;
        drain.pour();
      }
      // The roll watcher sees only the wave motion (as on the old page); the ride's knockdown pours at pourAt.
      drain.update(dt, motion.roll, model.root, atmos.ambient, renderer.domElement.clientHeight);
      page.drains = drain.count;
    }
    // Where the picture has caught up with the simulator, everything it has told has happened: the track's last
    // row can fall just short of the failure that stopped the clock, and the band read "Everything working".
    const failedNow = r ? failuresAt(r, h >= shownTo - 1e-6 ? h + 1 : h) : new Map<string, string>();
    // Your own boat's snag light follows the simulator's word, so it goes out when the snag has gone:
    // the status the picture has reached (`shown`), not the simulator's latest, which runs ahead of it.
    if (!SPECTATE && watch === "boat" && shown?.snagged === false) failedNow.delete("entangled");
    for (const part of page.force.failed) if (!failedNow.has(part)) failedNow.set(part, "forced for a picture");
    model.gear.update(
      {
        speed: stw / spec.cruiseSpeed,
        rudder: rudderFor(dt > 0 ? step / dt : 0),
        sun: r ? (valueAt(r, r.ghi, h) ?? 0) / 1000 : 0.5,
        comms: r ? commsAt(r, h) ?? "" : "",
        flow: apparentFlow(wu, wv, stw, 90 - THREE.MathUtils.radToDeg(smoothYaw)),
        failed: failedNow,
      },
      t,
    );
    if (propWash) {
      // Each running motor's churned trail astern of its propeller; a dead motor's dies as it runs down.
      const yaw = smoothYaw ?? 0;
      model.gear.props.forEach((p, i) => p.getWorldPosition((propAt[i] ??= new THREE.Vector3())));
      propWash.surface = (x, z) => sea.surfaceAt(comps, x, z, t);
      propWash.update(t, propAt, -Math.cos(yaw), Math.sin(yaw), model.gear.shown.spin, stw, spec.cruiseSpeed, hs, atmos.foamLight, power);
    }
    // The strip's equipment cell (the same icons as Watch a voyage): the watched boat's parts at the shown hour.
    const partsNow = equipmentParts(spec.key, r ? commsAt(r, h) : null, failedNow);
    equipmentIcons(partsNow, true, "", false);
    showCalmBoat(partsNow);
    model.rig?.update(dt, {
      flow: apparentFlow(wu, wv, stw, 90 - THREE.MathUtils.radToDeg(smoothYaw)),
      plan: wheelNow ? wheelNow.plan : r ? planAt(r, h) : null,
      rudder: model.gear.shown.rudder,
    });
  }
  wake?.update(comps, t, place, stw, hs);
  const dy = motion.heave - rigHeave;
  rigHeave = motion.heave;
  camera.position.y += dy;
  // A knockdown shakes the camera for a moment: undo last frame's shake, add this one's.
  camera.position.sub(shake);
  const sk = t - kick.t;
  if (sk >= 0 && sk < 0.9 && !stillCamera) shake.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.35 * (1 - sk / 0.9));
  else shake.set(0, 0, 0);
  camera.position.add(shake);
  controls.target.y += dy;
  const target = THREE.MathUtils.clamp((Math.hypot(wu, wv) * KN - 15) / 20, 0, 1);
  storm += (target - storm) * Math.min(1, dt * 1.5);
  // Before the first hour is logged the track is empty (positionAt would be NaN, and a NaN sun
  // turns the whole picture black, #334): stand at the boat's reported start instead.
  const st0 = page.status?.boat;
  // Practice off Annapolis: the boat is where the wheel has sailed her from the course's start.
  const prac = practiceAt && wheelNow ? toLatLon(practiceAt, wheelNow) : practiceHere;
  if (VISIT && !visitAimed && !arrival) {
    visitAimed = true;
    aimAt(VISIT.look); // look past her at the land, as the old page did
  }
  const [lat, lon] = (landing && dockNow ? [dockNow.lat, dockNow.lon] : null) ?? arrival ?? (dockNow && !wheelNow ? [dockNow.lat, dockNow.lon] : null) ?? (VISIT ? [VISIT.lat, VISIT.lon] : null) ?? (r && r.h.length ? positionAt(r, h) : st0 ? [st0.lat, st0.lon] : prac ? [prac.lat, prac.lon] : (SPOT ?? [36.65, -74.94]));
  // Every practice's marks, the drill's included: it has no course start (practiceAt), and its mark
  // never left the scene's origin, inside her hull at the foot of the mast (Elena, 15 Nov).
  if (wheelNow) buoys.update(wheelNow, t, wheel.wheel?.s.mark ?? 0, comps, wu, wv);
  if (practiceAt && wheelNow && ghostTrack && wheel.wheel) {
    const g = ghostAt(ghostTrack, wheel.wheel.s.t)!;
    const dx = g.x - wheelNow.x;
    const dz = -(g.y - wheelNow.y);
    const gy = heightAt(comps, dx, dz, t);
    const g0 = ghostAt(ghostTrack, wheel.wheel.s.t - 1)!;
    const gstw = Math.hypot(g.x - g0.x, g.y - g0.y); // m/s over the last second
    ghost.update(dx, dz, gy, THREE.MathUtils.degToRad(90 - g.heading), rollFromWheel(g.heel), apparentFlow(wu, wv, gstw, g.heading), dt, NAV_NIGHT.value);
    page.ghost = { shown: ghost.group.visible, m: Math.round(Math.hypot(dx, dz)) };
  } else {
    ghost.hide();
    page.ghost.shown = false;
  }
  // A race: the other boat, her own model, where her track says she is (both tracks are cut at the clock's hour).
  const her = RACE && watch === "boat" ? rep("ghost") : null;
  const her0 = page.status?.ghost;
  // Once the picture is past her last row she has finished or is gone, so she is no longer drawn.
  if (her && (her.h.length ? !page.status?.over || h <= lastHour(her) + 1e-6 : !!her0) && page.race && modelsIn) {
    if (!rival.built) {
      const b = page.race.bases[1];
      const rs = isStock(b) ? STOCK[b] : b === "revc" || b === "revb" || b === "reve1" ? RANDOLPH : KAYAK;
      // Her detailed model first, if she is the Randolph boat (it loads on demand): she is drawn once it is in.
      if (rs === RANDOLPH && !randolphSettled()) void loadRandolphModel();
      else {
        const m = BUILDERS[rs.key](quality);
        reflectable(m.root);
        rival.set(m);
      }
    }
    const hh = Math.min(h, lastHour(her));
    // Before her first hour is logged (the race opens paused) she is at her reported start, as your boat is.
    const [blat, blon] = her.h.length ? positionAt(her, hh) : [her0!.lat, her0!.lon];
    const bh = (her.h.length ? angleAt(her, her.heading, hh) : her0!.heading) ?? 0;
    const o = rivalOffset([lat, lon], [blat, blon], r ? (angleAt(r, r.heading, h) ?? 0) : 0);
    const heel = her.heel ? (valueAt(her, her.heel, hh) ?? 0) : 0;
    rival.update(o.dx, o.dz, heightAt(comps, o.dx, o.dz, t), THREE.MathUtils.degToRad(90 - bh), THREE.MathUtils.degToRad(heel), apparentFlow(wu, wv, her.h.length ? (valueAt(her, her.stw, hh) ?? 0) : 0, bh), dt, o.m);
    page.rival = { shown: rival.group.visible, m: Math.round(o.m), bearing: Math.round((THREE.MathUtils.radToDeg(Math.atan2(o.dx, -o.dz)) + 360) % 360) };
  } else {
    rival.hide();
    page.rival.shown = false;
  }
  rivalTagDue = true;
  const ms = (r ? utc(r.start) + h * 3600e3 : Date.UTC(2020, 3, 1, 14) + PRACTICE_SHIFT_H * 3600e3) + page.force.skyHours * 3600e3;
  const sp = sunPosition(ms, lat, lon);
  film.lat = lat;
  film.lon = lon;
  if (Number.isFinite(lat)) atmos.setCelestial(ms, lat, lon);
  if (Number.isFinite(lat)) sea.setBay(inChesapeake(lat, lon));
  atmos.sprayFar = sprayVisibility(Math.hypot(wu, wv));
  atmos.cloud = clouds.cover; // last frame's, which is close enough
  atmos.rain = clouds.rainShade;
  atmos.set(sp.el, sp.az, storm);
  if (SPECTATE) skyGuide(sp.el, sp.az);
  showWreck(lat, lon);
  clouds.update(t, dt, camera, cloudFromSun(r ? valueAt(r, r.ghi, h) : null, sp.el), storm, fogChance(lat, lon, Math.hypot(wu, wv) * KN, ms / 86400e3), wu, -wv, atmos.sunDir, atmos.fog.color, atmos.ambient, r?.rain ? valueAt(r, r.rain, h) : null);
  clouds.setMoon(atmos.moonDir, atmos.moonlight);
  clouds.closeIn(atmos.fog);
  // The sea mirrors the cloud deck, so sea and sky meet without a line (Kai's Clouds.seaSky, sky PR).
  (clouds as { seaSky?: (out: THREE.Vector4) => void }).seaSky?.(seaUniforms.uSeaSky.value);
  (clouds as { seaBreak?: (out: THREE.Vector4) => void }).seaBreak?.(seaUniforms.uSeaBreak.value);
  const rate = r?.rain ? valueAt(r, r.rain, h) : null;
  // Gathered into showers: grey curtains on the horizon, harder rain when one passes over.
  bands.update(t, camera, rate != null ? rainFromRate(rate) : rainFromStorm(storm), wu, -wv, atmos.fog, atmos.ambient);
  rain.update(t, camera, bands.local, wu, -wv, atmos.ambient);
  // Wet from rain, and from spray once the waves get up; soaked after a knockdown, drying over a minute or so.
  const dunked = drain ? 1 - THREE.MathUtils.smoothstep(drain.sinceDrain, 20, 80) : 0;
  const wetNow = Math.min(1, Math.max(dunked, rain.amount + THREE.MathUtils.smoothstep(hs, 1, 4) * 0.8));
  wet?.set(wetNow);
  page.wet = wetNow;
  setRainOnSea(rate != null ? rainFromRate(rate) : rainFromStorm(storm), bands.local, quality === "low"); // rings on the sea (rainRings.ts)
  page.bands = bands.shown;
  traffic?.update(lat, lon, ms / 1000, atmos.fog.far, sea.waveHeight);
  if (traffic) page.ships = traffic.shown;
  wildlife?.update(lat, lon, ms / 1000, atmos.fog.far, sea.waveHeight, (a, b) => traffic?.water(a, b) ?? true, t);
  if (wildlife) page.wildlife = wildlife.shown;
  renderer.getDrawingBufferSize(sprayBuf);
  spray.update(t, camera, sprayBuf.y, sprayFor(Math.hypot(wu, wv)), wu, -wv, sea.waveHeight, atmos.ambient);
  page.spindrift = spray.amount;
  sea.setSun(atmos.glintDir, atmos.glintLight);
  wake?.setLight(atmos.foamLight);
  updateLand(t, dt, lat, lon, sp.el, hs, wu, wv, comps);
  sound.rig = rigOf(spec.key);
  sound.length = spec.length;
  if (contact?.splash) sound.splash(contact.splash);
  const feel = smoothYaw != null ? apparentFlow(wu, wv, stw, 90 - THREE.MathUtils.radToDeg(smoothYaw)) : null;
  sound.update(dt, { wind: Math.hypot(wu, wv), hs, tp, rain: rain.amount, near: camera.position.distanceTo(controls.target), stw, apparent: feel ? Math.hypot(feel.x, feel.z) : undefined, luff: (wheelNow as { luff?: number } | null)?.luff });
  wheelCamera(dt, t);
  markPointer();
  if (page.scene === "arrival" && arrival) {
    knockCut?.cancel();
    // The finish scene's own shot: past the boat to Cabo da Roca (helm/arrivalShot.ts).
    arrivalT += dt;
    const s = arrivalShot(filmHost, bearing(arrival, [CABO_DA_ROCA.lat, CABO_DA_ROCA.lon]), arrivalStill ? 0 : arrivalT, arrivalHeld ?? undefined);
    arrivalHeld = s.held;
    camera.position.copy(s.pos);
    camera.quaternion.copy(s.quat);
    if (camera.fov !== s.fov) {
      camera.fov = s.fov;
      camera.updateProjectionMatrix();
    }
    page.arrivalShot = { cape: s.cape, boat: s.boat };
  } else if (onboard && onboardOk()) {
    // On board (helm/onboard.ts): a knockdown is lived through from her deck, not cut away from.
    if (knockCut) {
      knockCut.cancel();
      knockCut = null;
    }
    onboardCamera();
  } else {
    if (onboard) setOnboard(false, true); // another camera took over (the wheel, the cinematic, a card)
    if (knockCut && (cine.on || wheelNow)) knockCut.cancel();
    if (knockCut && !knockCut.update(dt)) knockCut = null;
    if (!knockCut && !cine.update(dt)) controls.update();
  }
  if ((dock || landing) && !wheelNow) dockView();
  frameBoat(dt);
  if (onboard && camera.view?.enabled) camera.clearViewOffset(); // on board the lens is centred: the frame isn't composed round her
  const floor = heightAt(comps, camera.position.x, camera.position.z, t) + 0.35;
  if (camera.position.y < floor) camera.position.y = floor;
  // The other boat: a tag on the horizon in its direction, with the distance.
  const other = rep(watch === "boat" ? "ghost" : "boat");
  if (r && other && page.ready) {
    // Base mode: our boat is where base guesses it is, whichever end of the tag it's on.
    const est = hidden() ? page.status?.base?.estimate : undefined;
    const guess = (p: [number, number]): [number, number] => (est ? [est.lat, est.lon] : p);
    const me = watch === "boat" ? guess(positionAt(r, h)) : positionAt(r, h);
    const it = watch === "ghost" ? guess(positionAt(other, Math.min(h, lastHour(other)))) : positionAt(other, Math.min(h, lastHour(other)));
    const km = Math.hypot((it[0] - me[0]) * 111, (it[1] - me[1]) * 111 * Math.cos((me[0] * Math.PI) / 180));
    const b = bearing(me, it);
    const a = THREE.MathUtils.degToRad(b);
    proj.set(Math.sin(a) * 2500, 2, -Math.cos(a) * 2500).project(camera);
    // Only while the ghost's direction is on screen, and the whole tag stays inside it (a
    // tag half off the right edge read as a stray "2" under the map: Leo and Elena, F5).
    const vis = proj.z < 1 && Math.abs(proj.x) < 1 && Math.abs(proj.y) < 1;
    ghostTag.hidden = !vis;
    if (vis) {
      ghostTag.textContent = page.race ? farBoatTag(page.race.names[watch === "boat" ? 1 : 0], km) : `${watch === "boat" ? "Ghost" : "You"} · ${km < 1 ? "alongside" : `${km.toFixed(0)} km`}`;
      const half = ghostTag.offsetWidth / 2 + 8;
      ghostTag.style.left = `${THREE.MathUtils.clamp(((proj.x + 1) / 2) * window.innerWidth, half, window.innerWidth - half)}px`;
      ghostTag.style.top = `${((1 - proj.y) / 2) * window.innerHeight}px`;
      if (km < 1) ghostTag.hidden = true; // the strip says "level"
      // In a race: the other boat's own tag is over her while she is near, and a boat whose race is over has no tag.
      if (RACE && (!$("rivaltag").hidden || (!!page.status?.over && h > lastHour(other) + 1e-6))) ghostTag.hidden = true;
    }
  } else ghostTag.hidden = true;
  showOrderLine(hdg, comps, t);
  page.third = [third.x, third.y];
  renderer.getDrawingBufferSize(bufSize);
  mirror.setSize(bufSize.x, bufSize.y);
  mirror.update(renderer, scene, camera, sea.waveHeight, motion.heave);
  sea.setMirror(mirror.target.texture, mirror.textureMatrix, mirror.strength, mirror.level);
  page.mirror = mirror.strength;
  atmos.render();
  dockViewOff();
  if (rivalTagDue) placeRivalTag();
  if (chart && game.boat && !game.ghost) {
    // A watched voyage: the one boat's track so far.
    if (chartDirty) {
      chart.setLanes([{ rep: game.boat, colours: TRACK.kayak }], 0);
      chartDirty = false;
    }
    chart.draw(page.card ? 1e9 : hour, performance.now());
  } else if (chart && game.boat && game.ghost) {
    if (chartDirty) {
      const known = hidden() ? knownLanes() : null;
      chart.setLanes(
        known
          ? [...known, { rep: game.ghost, colours: GHOST }]
          : [
              { rep: game.boat, colours: TRACK.kayak, bright: trimRanges() },
              { rep: game.ghost, colours: GHOST },
            ],
        watch === "boat" ? 0 : known ? known.length : 1,
      );
      chartDirty = false;
    }
    chart.draw(page.card ? 1e9 : hour, performance.now());
  }
  if (!(r && page.ready)) $("clock").textContent = "";
  else drawWhen();
  // The panel and the dial read the picture too, twice a second while it moves (they used to wait for the next status,
  // up to three days of voyage away after playing fast, and disagreed with the strip).
  if (r && page.ready && !page.card && !wheel.on && t - panelAt > 0.5 && Math.abs(hour - readAt) > 1e-4) {
    panelAt = t;
    const st = shown ?? page.status;
    if (st) showReadings(st);
  }
  // The strip's instruments read the picture too, a few times a second (not in base mode: base only knows its reports).
  if (r && page.ready && t - stripAt > 0.25) {
    stripAt = t;
    // Only what the track has logged: before its first hour the first status's numbers stay (Leo).
    const live: Parameters<typeof showStrip>[0] = {};
    if (valueAt(r, r.wind_u, h) != null && valueAt(r, r.wind_v, h) != null) {
      live.windKn = Math.hypot(wu, wv) * KN;
      live.windTo = (Math.atan2(wu, wv) * 180) / Math.PI;
    }
    if (valueAt(r, r.hs, h) != null) {
      live.waves = hs;
      seaHs = hs; // the panel says the same figure (showReadings)
    }
    if (!hidden()) {
      live.heading = wheelNow ? wheelNow.heading : hdg;
      live.speedKn = stw * KN;
      // Before the first logged hour there's no reading yet: the status's own stays.
      // While she is thrown flat on screen the heel figure follows the picture, not the log's hourly lean (Elena).
      const kd = ride?.knockdown;
      const thrown = !!kd && t >= kd.start && t < kd.upright;
      const heel = r.heel ? (thrown ? ride!.heelDeg(motion.roll) : valueAt(r, r.heel, h)) : null;
      const soc = r.heel ? null : valueAt(r, r.soc, h);
      if (heel != null) live.heel = heel;
      if (soc != null) live.battery = soc * 100;
    }
    showStrip(live);
  }
  page.frames++;
  // The title's picture behind the page while it loaded (helm/still.ts): the sea is drawn now, so it
  // moves over the sea (still under the card and the bars) and fades out over half a second.
  if (page.frames === 1) fadeStill();
  page.hour = hour;
  page.simHour = shownTo;
}), [(r, sc, cam) => clouds.warm(r, sc, cam), intoTarget(() => mirror.target), ...atmos.postWarms()], () => atmos.sceneTarget());

// ---------- Set sail (the one-game plan, step 1; Rosa) ----------
// One entry for every way to start: the ocean crossing, Annapolis practice, a weather
// challenge. Jonas's Set sail card calls window.__setsail.start(choices); the URL carries
// the same choices, so a link (the title, the Boatyard's "Test it", Play again) opens the
// card filled in, and ?go=1 sets sail at once.
if (!shared && !PRACTICE && SS.when !== "calm") $<HTMLSelectElement>("launch").value = LAUNCH[SS.when];
// ?who=you&day=<one of the six launch days>: the card opens on that day ("Sail it yourself" after watching her).
if (!shared && !PRACTICE && params.get("who") === "you" && LAUNCH_DAYS.includes(params.get("day") ?? "")) $<HTMLSelectElement>("launch").value = String(LAUNCH_DAYS.indexOf(params.get("day")!));
if (!shared && !PRACTICE && SS.boat && boatRow(SS.boat)) {
  boatRow(SS.boat)!.checked = true;
  powerFor(SS.boat);
}

/** The choices the start card shows now. */
function currentSetSail(): SetSail {
  if (PRACTICE) return { ...SS, where: "annapolis", breeze: practiceBreeze, course: lastTrial ?? SS.course };
  return oceanSetSail();
}
/** The crossing's choices from the card's controls (on a practice page too, for its "Across the Atlantic" pill). */
function oceanSetSail(): SetSail {
  const lv = $<HTMLSelectElement>("launch").value;
  return { ...SS, where: "ocean", boat: chosenBoat(), when: lv === LAUNCH.rough ? "rough" : "calm", challenge: $<HTMLSelectElement>("challenge").value, course: "" };
}

/** Set sail with these choices: the same page and screen for every mode; switching between the ocean and Annapolis reloads into the other. */
async function startVoyage(s: SetSail): Promise<void> {
  if (PRACTICE) $("start").hidden = true;
  if ((s.where === "annapolis") !== PRACTICE) {
    location.assign(`helm.html${withChoices(location.search, s, true)}`);
    return;
  }
  history.replaceState(null, "", `helm.html${withChoices(location.search, s)}`);
  if (PRACTICE) {
    practiceBreeze = s.breeze;
    await depthsReady;
    await practiceSpell(s.course || "triangle");
    return;
  }
  if (boatRow(s.boat)) {
    boatRow(s.boat)!.checked = true;
    powerFor(s.boat);
  }
  $<HTMLSelectElement>("launch").value = LAUNCH[s.when];
  await challengesReady;
  const sel = $<HTMLSelectElement>("challenge");
  sel.value = challenges.some((c) => c.id === s.challenge) ? s.challenge : "";
  showChallenge();
  await begin();
}
(window as unknown as { __setsail: unknown }).__setsail = { options: SET_SAIL, implied, current: currentSetSail, start: startVoyage };
// The Set sail card draws its pills over the controls above (Jonas; Elena's approved wireframe).
// The boat on the water is always the one you'll sail: the cruiser for Annapolis, else the picked boat (Elena).
let previewed = "";
const previewBoat = (where: SetSail["where"]) => {
  const pick = chosenBoat();
  const key = where === "annapolis" ? "stock_cruiser31" : pick === MINE ? String(startMine?.base ?? "kayak") : pick || "kayak";
  if (key === previewed) return; // only on a change, so a player's own zoom is left alone
  const first = !previewed;
  previewed = key;
  useBoat(key);
  // The page's own opening view, except a practice page: it opens on the cruiser, who needs the
  // same step back as when she's picked, or the camera sits under her sails (Rosa's frame 1).
  if (first && key !== "stock_cruiser31") return;
  // Far enough back to see all of her, mast and sails included, beside the card.
  const off = camera.position.clone().sub(controls.target);
  // On a phone she sits in the band under the bar: further back again, so her masthead clears it.
  // The 6.5 is for the crossing card's band at 390x844 (328 px); a shorter band steps back further.
  const band = phoneBand();
  const back = spec.length > 5 ? (window.innerWidth < 700 ? 6.5 * Math.max(1, 328 / Math.max(120, band.bottom - band.top)) : 4.5) : 2.8;
  camera.position.copy(controls.target).add(off.setLength(spec.length * back));
};
/** Your best time on a practice course in a wind, for the card ("Your best: 14:32"); null before a first finish. */
const bestFor = (course: string, breeze: string): string | null => {
  if (course !== "triangle" && course !== "light") return null;
  const t = readBest(bestKey(course, breeze as Breeze));
  return t == null ? null : trialClock(t);
};
if (!shared) mountSetSailCard({
    current: currentSetSail,
    start: startVoyage,
    challengesReady,
    preview: previewBoat,
    best: bestFor,
    // Who steers (M2, R2): with the autopilot, Set sail opens her voyage of that day on this screen (?watch=).
    // On for everyone (John, 13 Nov: "shove everything out the door now"); ?who=autopilot still opens the card on her.
    who: whoFromUrl(location.search),
    voyages: loadIndex(params.get("data") ?? "./voyages").catch(() => []),
    watch: (file: string, place?: string) => location.assign(watchLink(location.search, file, place)),
    race: (a: RaceId, b: RaceId, day: string) => location.assign(raceLink(location.search, a, b, day)),
  });
// On a practice page the card's Annapolis choice is caught by the card itself (it calls start);
// the crossing must not begin() here, among the Bay's marks, so it reloads into a voyage page.
if (!shared && PRACTICE)
  $("go").addEventListener(
    "click",
    (e) => {
      e.stopImmediatePropagation();
      void startVoyage(oceanSetSail());
    },
    true,
  );
// ?go=1: the card (or a link) already chose; set sail at once.
if (!shared && !PRACTICE && !SPECTATE && params.get("go") === "1") void challengesReady.then(() => startVoyage({ ...currentSetSail(), challenge: SS.challenge || currentSetSail().challenge }));
// A watch or race link goes straight to the sea: there's nothing to pick. Any trouble opening the file
// brings the Set sail card back with why.
if (SPECTATE) {
  $("start").hidden = true;
  $("loadtext").textContent = WATCH ? "Loading the voyage…" : "Getting both boats ready…";
  if (WATCH) $("loading").querySelector(".muted")!.textContent = "";
  $("keyhint").textContent = "Space pause · 1–5 how fast time runs · ? all keys"; // no steering keys here
  $("loading").hidden = false;
  void begin();
}
