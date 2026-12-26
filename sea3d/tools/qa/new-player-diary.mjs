// Plays one crossing as somebody who has never seen the game, and keeps a diary: what was on the screen,
// when, and how long nothing happened. It judges nothing; a person reads the diary and the pictures.
//   node tools/qa/new-player-diary.mjs [first|last|careful] [out folder] [button: rt|6|24|96] [minutes]
// `first` and `last` press that option on every decision; `careful` presses the one whose words say
// slower, safer or round. No button: the clock is left as the game sets it. Needs dist and PYODIDE_DIR.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright";
const [how = "first", out = "/tmp/diary", rate = "", minutes = "6"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const PORT = 4200 + ["first", "last", "careful"].indexOf(how);
const server = spawn("node_modules/.bin/vite", ["preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
if (process.env.PYODIDE_DIR)
  await context.route("https://cdn.jsdelivr.net/pyodide/v0.27.7/full/**", (route) => {
    const name = new URL(route.request().url()).pathname.split("/").pop();
    const type = /\.m?js$/.test(name) ? "text/javascript" : name.endsWith(".wasm") ? "application/wasm" : name.endsWith(".json") ? "application/json" : "application/octet-stream";
    route.fulfill({ body: readFileSync(`${process.env.PYODIDE_DIR}/${name}`), contentType: type, headers: { "access-control-allow-origin": "*" } });
  });
const page = await context.newPage();
const t0 = Date.now();
let pics = 0;
const say = (day, what) => console.log(`${String(Math.round((Date.now() - t0) / 1000)).padStart(4)}s  day ${day ?? "-"}  ${what}`);
const snap = async (n) => page.screenshot({ path: `${out}/${String(++pics).padStart(2, "0")}-${n}.jpg`, type: "jpeg", quality: 75 }).catch(() => {});
page.on("pageerror", (e) => say(null, `PAGE ERROR ${e.message}`));
try {
  await page.goto(`http://localhost:${PORT}/?quality=low`);
  await page.waitForSelector("#t-setsail"); await page.waitForTimeout(3000); await snap("title");
  await page.click("#t-setsail");
  const seen = new Set(); let pressed = false, calls = 0, last = "";
  const end = Date.now() + Number(minutes) * 60000;
  while (Date.now() < end) {
    const s = await page.evaluate(() => {
      const on = (id) => { const e = document.getElementById(id); return e && !e.hidden && getComputedStyle(e).display !== "none" && getComputedStyle(e).visibility !== "hidden" ? e.innerText.replace(/\s+/g, " ").trim() : ""; };
      return { goal: document.body.classList.contains("goal") ? on("goalcard") : "", tip: on("tip"), decide: on("decide"), arrive: on("arrive"), result: on("result"), start: on("start"),
        line: on("calm-top"), day: on("ct-day"), notes: [...document.querySelectorAll("#notes > *")].map((n) => n.innerText.replace(/\s+/g, " ").trim()) };
    });
    const once = async (kind, text) => { if (text && !seen.has(kind + text)) { seen.add(kind + text); say(s.day, `${kind}: ${text}`); if (kind !== "NOTE") await snap(kind.toLowerCase()); } };
    if (s.start) await once("SETSAIL", s.start);
    await once("GOAL", s.goal); await once("TIP", s.tip);
    for (const n of s.notes) await once("NOTE", n);
    if (s.day !== last && Number.parseInt(s.day.replace(/\D+/g, "")) % 10 === 0) say(s.day, `LINE: ${s.line}`);
    last = s.day;
    if (s.decide && !s.goal) {
      await once("DECIDE", s.decide); calls++;
      await page.waitForTimeout(2500); // the forecasts beside the options arrive after the card
      await snap("decide-full");
      const did = await page.evaluate((how) => {
        const b = [...document.querySelectorAll("#decidebtns button")].filter((x) => x.offsetParent && !x.disabled);
        const pick = how === "last" ? b.at(-1) : how === "careful" ? b.find((x) => /slow|safer|round|ease|hand her back|autopilot/i.test(x.innerText)) ?? b[0] : b[0];
        const all = b.map((x) => x.innerText.replace(/\s+/g, " ").trim()).join(" | "); pick?.click(); return `${all}  -> ${pick?.innerText.replace(/\s+/g, " ").trim()}`;
      }, how);
      say(s.day, `CHOSE: ${did}`);
      await page.waitForTimeout(700);
      continue;
    }
    // Stopped for something: read it, then press its own way on, as a player would.
    const on = page.locator("#notes .note:not(.out) .note-on");
    if (!s.goal && await on.first().isVisible().catch(() => false)) {
      await page.waitForTimeout(1500); await snap("stopped");
      say(s.day, `STOPPED (the boat line reads: ${await page.locator("#ct-boatok").innerText().catch(() => "-")})`);
      await on.first().click({ timeout: 3000 }).then(() => say(s.day, "PRESSED Carry on"), (e) => say(s.day, `could not press Carry on: ${e.message.split("\n")[0]}`));
      await page.waitForTimeout(500);
      continue;
    }
    if (rate && !pressed && !s.goal && s.line) { pressed = true; await page.click(`#calm-bar .cb-rate[data-rate="${rate}"]`).catch((e) => say(s.day, e.message)); }
    if (s.arrive) { await once("ARRIVE", s.arrive); await page.click("#arrivego").catch(() => {}); }
    if (s.result) { await page.waitForTimeout(2000); await once("RESULT", await page.locator("#result").innerText().then((t) => t.replace(/\s+/g, " "))); break; }
    await page.waitForTimeout(400);
  }
  say(null, `END after ${calls} decisions`); await snap("end");
} finally { await browser.close(); server.kill(); }
process.exit(0);
