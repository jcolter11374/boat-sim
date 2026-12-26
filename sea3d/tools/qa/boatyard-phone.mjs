// The Boatyard on a phone, a tablet and a desktop (25 Dec 2026): the two panels must not lie on top of
// each other, nothing may be wider than the screen, and the way to sea must be reachable.
// Needs a build in dist: npm run build, then node tools/qa/boatyard-phone.mjs. About 20 s.
import { spawn } from "node:child_process";
import { chromium } from "playwright";
const PORT = 4197;
const server = spawn("node_modules/.bin/vite", ["preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) bad++; };
try {
  for (const [name, width, height] of [["phone", 390, 844], ["phone sideways", 844, 390], ["tablet", 800, 1000], ["desktop", 1280, 720]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(`http://localhost:${PORT}/boatyard.html?quality=low`);
    await page.waitForFunction(() => document.querySelectorAll("#slots .slot").length > 0, null, { timeout: 30000 });
    const at = await page.evaluate(() => {
      const box = (id) => document.getElementById(id).getBoundingClientRect();
      const [a, b, v] = [box("sum"), box("parts"), box("views")];
      const over = (p, q) => !(p.bottom <= q.top || q.bottom <= p.top || p.right <= q.left || q.right <= p.left);
      return { panels: over(a, b), views: over(v, a) || over(v, b), wide: document.documentElement.scrollWidth - window.innerWidth };
    });
    check(!at.panels, `${name}: the build and the parts do not overlap`);
    check(!at.views, `${name}: the view buttons are clear of both panels`);
    check(at.wide <= 0, `${name}: nothing is wider than the screen`);
    const toast = await page.evaluate(() => {
      const t = document.getElementById("toast");
      t.textContent = "Link copied"; t.classList.add("show");
      const r = t.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      t.classList.remove("show");
      return hit === t;
    });
    check(toast, `${name}: a message is on top of the panels`);
    await page.locator("#sail-now").scrollIntoViewIfNeeded();
    check(await page.locator("#sail-now").isVisible(), `${name}: Take her to sea can be reached`);
    await page.close();
  }
} finally { await browser.close(); server.kill(); }
process.exit(bad ? 1 : 0);
