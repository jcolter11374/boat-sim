// Plays the simple sailing view in a headless browser (design review, 25 Dec 2026; John: "It feels a bit of a
// mess", "the game seems confusing and hard") and checks it, with pictures (src/helm/calm.ts):
//  1. on a plain crossing the instrument strip, the small chart and the Orders tab are not shown; one band
//     says where she is and how she is, in words; one bar holds the time buttons, Steer, Map and More;
//  2. the bar's buttons drive the game's own clock (Real time first, as on every speed bar);
//  3. Steer opens the orders, Map opens the chart, and the band steps aside for the chart;
//  4. More shows every instrument as before, is remembered after a reload, and "Simple view" goes back;
//  5. on a phone the band and the bar fit the screen;
//  6. watching a voyage keeps the full instruments.
//
//   tools/build_site.sh   (from the repo root: the page and the simulator)
//   node tools/qa/simple-view.mjs [picture folder]
//
// Thread sandboxes can't reach the Pyodide CDN: PYODIDE_DIR=<unpacked pyodide release> serves it from
// disk, as tests/smoke.mjs does. Exits 1 if any check fails.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright";

const out = process.argv[2];
if (out) mkdirSync(out, { recursive: true });
const PORT = 4187;
const URL = `http://localhost:${PORT}/`;
const server = spawn("node_modules/.bin/vite", ["preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
let bad = 0;
const check = (ok, words) => { console.log(`${ok ? "ok  " : "FAIL"} ${words}`); if (!ok) bad++; };
const Q = process.env.QUALITY ?? "low";

async function fresh(viewport) {
  const context = await browser.newContext({ viewport });
  if (process.env.PYODIDE_DIR) {
    await context.route("https://cdn.jsdelivr.net/pyodide/v0.27.7/full/**", (route) => {
      const name = new globalThis.URL(route.request().url()).pathname.split("/").pop();
      const type = name.endsWith(".mjs") || name.endsWith(".js") ? "text/javascript" : name.endsWith(".wasm") ? "application/wasm" : name.endsWith(".json") ? "application/json" : "application/octet-stream";
      route.fulfill({ body: readFileSync(`${process.env.PYODIDE_DIR}/${name}`), contentType: type, headers: { "access-control-allow-origin": "*" } });
    });
  }
  const page = await context.newPage();
  page.on("pageerror", (e) => { console.error("page error:", e.message); bad++; });
  return { context, page };
}
const shown = (page, id) => page.evaluate((i) => { const e = document.getElementById(i); if (!e || e.hidden) return false; const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.display !== "none" && s.visibility !== "hidden" && Number(s.opacity) > 0.5; }, id);
const text = (page, id) => page.evaluate((i) => document.getElementById(i)?.textContent?.replace(/\s+/g, " ").trim() ?? "", id);
const shot = async (page, name) => { if (out) await page.screenshot({ path: `${out}/${name}.png` }).catch(() => {}); };
const pressed = (page) => page.evaluate(() => [...document.querySelectorAll("#calm-bar .cb-rate[aria-pressed=true]")].map((b) => b.textContent.trim()));
const toSea = async (page, more = "") => {
  await page.goto(`${URL}helm.html?sail&quality=${Q}${more}`);
  await page.waitForFunction(() => document.body.classList.contains("goal") || window.__helm?.error, null, { timeout: 240000 });
  await page.waitForTimeout(800);
  await page.keyboard.press("End"); // the goal card goes on any key
  await page.waitForFunction(() => !document.body.classList.contains("goal"), null, { timeout: 30000 });
  await page.waitForTimeout(2500);
};

{
  const { context, page } = await fresh({ width: 1280, height: 720 });
  await toSea(page);
  // 1. What is on the screen.
  check((await shown(page, "calm-top")) && (await shown(page, "calm-bar")), "a plain crossing opens in the simple view: the band and the bar are up");
  for (const id of ["strip", "orders-tab", "mapbox"]) check(!(await shown(page, id)), `the old ${id} is not shown`);
  const band = { day: await text(page, "ct-day"), togo: await text(page, "ct-togo"), lead: await text(page, "ct-lead"), bat: await text(page, "ct-bat"), sea: await text(page, "ct-sea"), boat: await text(page, "ct-boatok") };
  check(/^Day \d/.test(band.day) && /^[\d,]+ km to go$/.test(band.togo), `the band says where she is: "${band.day}, ${band.togo}"`);
  check(/autopilot$/.test(band.lead), `and how she stands: "${band.lead}"`);
  check(/^\d+%$/.test(band.bat) && /^(Calm|Gentle|Moderate|Rough|Very rough|Storm), [\d.]+ m waves$/.test(band.sea) && band.boat === "Everything working", `and how she is, in words: battery ${band.bat}, sea "${band.sea}", boat "${band.boat}"`);
  const controls = await page.evaluate(() => [...document.querySelectorAll("#calm-bar button")].map((b) => b.textContent.trim() || b.getAttribute("aria-label")));
  check(controls.length === 8 && controls[1] === "Real time", `the bar has 8 buttons, Real time first of the speeds: ${controls.join(", ")}`);
  await shot(page, "1-simple-view");
  // 2. The bar drives the clock.
  await page.click('#calm-bar .cb-rate[data-rate="24"]');
  await page.waitForTimeout(400);
  check((await page.evaluate(() => window.__helm.clock)) === 24 && (await pressed(page)).join() === "Fast", "Fast sets the clock to a day a second, and shows pressed");
  await page.click("#cb-pause");
  await page.waitForTimeout(400);
  check((await page.evaluate(() => window.__helm.clock)) === 0 && (await page.evaluate(() => document.getElementById("cb-pause").classList.contains("paused"))), "the pause button stops the clock, and turns into a play button");
  await page.keyboard.press("Digit3");
  await page.waitForTimeout(400);
  check((await pressed(page)).join() === "Sail", "a speed key shows on the bar too (key 3: Sail)");
  await page.click("#cb-pause");
  // 3. Steer and Map.
  await page.click("#cb-steer");
  await page.waitForFunction(() => document.getElementById("orders").classList.contains("open"), null, { timeout: 5000 }).catch(() => {});
  check(await page.evaluate(() => document.getElementById("orders").classList.contains("open")), "Steer opens the orders");
  await page.waitForTimeout(900);
  await shot(page, "2-steer");
  await page.keyboard.press("Escape");
  await page.click("#cb-map");
  await page.waitForTimeout(900);
  check((await page.evaluate(() => document.getElementById("mapbox").classList.contains("big"))) && (await shown(page, "mapbox")), "Map opens the chart");
  check(!(await shown(page, "calm-top")), "the band steps aside for the chart");
  await shot(page, "3-map");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(600);
  check((await shown(page, "calm-top")) && !(await shown(page, "mapbox")), "closing the chart brings the band back, and no small chart");
  // 4. More, remembered, and back.
  await page.click("#cb-more");
  await page.waitForTimeout(900);
  check((await shown(page, "strip")) && (await shown(page, "mapbox")) && (await shown(page, "orders-tab")) && !(await shown(page, "calm-top")) && !(await shown(page, "calm-bar")), "More shows every instrument as before, and the simple view goes");
  await shot(page, "4-more");
  await page.goto(`${URL}helm.html?quality=${Q}`);
  await page.waitForFunction(() => document.getElementById("ss-continue-go") && !document.getElementById("ss-continue").hidden, null, { timeout: 120000 });
  await page.click("#ss-continue-go");
  await page.waitForFunction(() => document.body.classList.contains("sailing"), null, { timeout: 240000 });
  await page.waitForTimeout(2500);
  check((await shown(page, "strip")) && !(await shown(page, "calm-bar")), "after a reload the voyage comes back with every instrument still shown");
  check(await shown(page, "calm-back"), "and a Simple view button");
  await page.click("#calm-back");
  await page.waitForTimeout(600);
  check((await shown(page, "calm-bar")) && !(await shown(page, "strip")), "Simple view goes back");
  await context.close();
}
// 5. A phone.
{
  const { context, page } = await fresh({ width: 390, height: 844 });
  await toSea(page);
  const fit = await page.evaluate(() => ["calm-top", "calm-bar"].map((id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && r.width > 100; }));
  check(fit.every(Boolean), "on a phone the band and the bar are inside the screen");
  const cut = await page.evaluate(() => [...document.querySelectorAll("#calm-bar button")].filter((b) => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth; }).map((b) => b.textContent.trim() || b.id));
  check(!cut.length, `and so is every button on the bar${cut.length ? ` (cut off: ${cut.join(", ")})` : ""}`);
  const apart = await page.evaluate(() => document.getElementById("calm-top").getBoundingClientRect().bottom < document.getElementById("calm-bar").getBoundingClientRect().top);
  check(apart, "and clear of each other");
  await shot(page, "5-phone");
  // The orders sheet sits on the bar, not over it (review of PR 692).
  await page.click("#cb-steer");
  await page.waitForTimeout(1500);
  const sheet = await page.evaluate(() => ({ open: document.getElementById("orders").classList.contains("open"), bottom: document.getElementById("orders").getBoundingClientRect().bottom, bar: document.getElementById("calm-bar").getBoundingClientRect().top }));
  check(sheet.open && sheet.bottom <= sheet.bar + 1, `on a phone Steer opens the orders above the bar (sheet ends at ${Math.round(sheet.bottom)}, bar starts at ${Math.round(sheet.bar)})`);
  await shot(page, "6-phone-steer");
  await context.close();
}
// 6. Watching a voyage: the full instruments, as before.
{
  const { context, page } = await fresh({ width: 1280, height: 720 });
  await page.goto(`${URL}helm.html?quality=${Q}&watch=2020-06-01`);
  await page.waitForFunction(() => window.__helm?.ready || window.__helm?.error, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  check((await shown(page, "strip")) && !(await shown(page, "calm-top")) && !(await shown(page, "calm-bar")), "a watched voyage keeps the instrument strip, with no simple view");
  await context.close();
}

await browser.close();
server.kill();
console.log(bad ? `${bad} check(s) failed` : "all checks passed");
process.exit(bad ? 1 : 0);
