// Pictures of Cabo da Roca's lighthouse as the finish scene shows it, in a headless browser,
// without sailing a crossing first (Dec 2026, the Sculta trial: docs/qa/sculta-trial-2026-12.md).
//
//   npm run build   (with the Lisbon coast in public/land and the model in public/models)
//   node tools/qa/roca-light.mjs <picture folder> [name]
//
// Full-quality graphics (?gl=full), so the edges are smooth even with no graphics card; slow there.
// Writes <name>.png (the whole finish scene) and prints whether the model or the stand-in was drawn.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const out = process.argv[2] ?? "roca-light";
const name = process.argv[3] ?? "finish";
mkdirSync(out, { recursive: true });
const PORT = 4186;
const server = spawn("node_modules/.bin/vite", ["preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
const done = (code) => { server.kill(); process.exit(code); };
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
page.on("pageerror", (e) => console.error("page error:", e.message));
const asked = [];
page.on("response", (r) => { if (r.url().includes("landmark_")) asked.push(`${r.status()} ${r.url().split("/").pop()}`); });
await page.goto(`http://localhost:${PORT}/helm.html?gl=full&quality=low`);
await page.waitForFunction(() => window.__helm && window.__helm.frames > 2, null, { timeout: 180000 });
await page.evaluate(() => { document.getElementById("start").hidden = true; });
await page.evaluate(() => { void window.__helm.arrive(59.3, 600); });
await page.waitForFunction(() => window.__helm.scene === "arrival", null, { timeout: 120000 });
await page.waitForTimeout(Number(process.env.SETTLE_MS ?? 45000)); // the land and the model load, the shot settles
console.log("landmark files asked for:", asked.join(", ") || "none");
await page.screenshot({ path: `${out}/${name}.png` });
await browser.close();
done(0);
