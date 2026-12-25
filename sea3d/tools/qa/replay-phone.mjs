// The voyage replay on phones and small windows: the instrument strip's readouts must not overlap or
// be cut short, and the settings panel must sit between the menu and the strip.
//   npm run build && node tools/qa/replay-phone.mjs [picture folder]
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const out = process.argv[2] ?? "/tmp/replay-phone";
mkdirSync(out, { recursive: true });
const PORT = 4197, URL = `http://127.0.0.1:${PORT}/`;
const server = spawn("node_modules/.bin/vite", ["preview", "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], { stdio: "ignore" });
let bad = 0;
const check = (ok, words) => { console.log(`${ok ? "ok  " : "FAIL"} ${words}`); if (!ok) bad++; };
let browser;
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(URL)).ok) break; } catch { await new Promise((r) => setTimeout(r, 200)); } }
  browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const [width, height, live] of [[360, 740], [390, 844], [390, 844, true], [844, 390], [820, 1180], [1280, 720]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(`${URL}voyage.html?quality=low`);
    await page.waitForFunction(() => /km|%|kn/.test(document.getElementById("strip")?.textContent ?? "") && document.getElementById("w-date")?.textContent, null, { timeout: 60000 });
    // The menu slides away once the replay is on (the mouse at the top edge brings it back).
    await page.mouse.move(width / 2, height / 2);
    await page.waitForFunction(() => (document.getElementById("topbar")?.getBoundingClientRect().bottom ?? 0) <= 0, null, { timeout: 20000 }).catch(() => {});
    // The live tracker shows two more readings; stand in for it with typical words.
    if (live) await page.evaluate(() => { for (const [c, v, w] of [["c-report", "l-age", "3 h ago"], ["c-eta", "l-eta", "24 Jun"]]) { document.getElementById(c).hidden = false; document.getElementById(v).textContent = w; } });
    await page.waitForTimeout(1000);
    const r = await page.evaluate(() => {
      const box = (e) => e.getBoundingClientRect();
      const seen = (e) => box(e).width > 0 && box(e).height > 0;
      const strip = document.getElementById("strip"), s = box(strip);
      const cells = [...strip.querySelectorAll(".cell, #keysbtn")].filter(seen);
      const over = [];
      // The time cell's buttons can spill out of it, so measure what is drawn: buttons and words.
      const parts = [...strip.querySelectorAll("#tb button, .v, .l, #eq, #keysbtn")].filter(seen);
      for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
        const a = box(parts[i]), b = box(parts[j]);
        if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3) over.push(`${parts[i].id || parts[i].textContent.trim()} / ${parts[j].id || parts[j].textContent.trim()}`);
      }
      const cut = parts.filter((e) => e.matches(".v") && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim());
      const out = cells.filter((e) => box(e).top < s.top - 1 || box(e).bottom > s.bottom + 1 || box(e).right > innerWidth).map((e) => e.id || e.className);
      const p = document.getElementById("top"), t = box(p), bar = document.getElementById("topbar");
      return { over, cut, out, open: p.classList.contains("open"), top: t.top, bottom: t.bottom, strip: s.top, scrolled: p.scrollTop, bar: bar ? Math.max(0, box(bar).bottom) : 0, first: seen(strip.querySelector('[data-warp="0.000277778"]')) };
    });
    const at = `${width}x${height}${live ? " live" : ""}:`;
    check(!r.over.length, `${at} nothing in the strip overlaps ${r.over.join("; ")}`);
    check(!r.cut.length, `${at} no reading is cut short ${r.cut.join("; ")}`);
    check(!r.out.length, `${at} every readout is inside the strip ${r.out.join("; ")}`);
    check(r.first, `${at} Real time is on the speed bar`);
    if (r.open) check(r.top >= r.bar - 1 && r.bottom <= r.strip + 1 && !r.scrolled, `${at} the panel (${Math.round(r.top)} to ${Math.round(r.bottom)}, scrolled ${r.scrolled}) sits between the menu (${Math.round(r.bar)}) and the strip (${Math.round(r.strip)})`);
    await page.screenshot({ path: `${out}/${width}x${height}${live ? "-live" : ""}.jpg`, type: "jpeg", quality: 82 });
    await page.close();
  }
} finally { await browser?.close(); server.kill(); }
console.log(bad ? `${bad} failed` : "all checks passed");
process.exit(bad ? 1 : 0);
