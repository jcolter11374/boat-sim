// The title's "drawing without a graphics card" line (src/noCardNote.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { NO_CARD_HELP, isNoCard, mountNoCardNote } from "../src/noCardNote";

test("the name John's Chrome gave on 17 Dec 2026 is drawing without a card; so are SwiftShader and llvmpipe", () => {
  assert.ok(isNoCard("ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)"));
  assert.ok(isNoCard("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)"));
  assert.ok(isNoCard("llvmpipe (LLVM 15.0.7, 256 bits)"));
});

test("a real graphics card gets no line", () => {
  assert.ok(!isNoCard("ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 Ti (0x00002182) Direct3D11 vs_5_0 ps_5_0, D3D11)"));
  assert.ok(!isNoCard("Apple M2"));
  assert.ok(!isNoCard(""));
});

test("the help leads with the browser setting, by a word every browser's settings search finds", () => {
  assert.match(NO_CARD_HELP, /^If this computer has a graphics card.*search for "acceleration".*Remote Desktop/);
});

test("atmosphere.ts steps the look down on the same names (one pattern, not two)", () => {
  const src = readFileSync(fileURLToPath(new URL("../src/atmosphere.ts", import.meta.url)), "utf8");
  assert.match(src, /return isNoCard\(gpu\) &&/);
  assert.doesNotMatch(src, /swiftshader\|/);
});

/** Just enough of a page for mountNoCardNote. */
function fakeDoc() {
  const make = () => {
    const e: any = { hidden: false, attrs: {} as Record<string, string>, kids: [] as unknown[], listeners: {} as Record<string, () => void> };
    e.setAttribute = (k: string, v: string) => (e.attrs[k] = v);
    e.addEventListener = (k: string, f: () => void) => (e.listeners[k] = f);
    e.replaceChildren = (...k: unknown[]) => (e.kids = k);
    return e;
  };
  const line = make();
  line.hidden = true;
  return { line, doc: { getElementById: (id: string) => (id === "t-nocard" ? line : null), createElement: make } as unknown as Document };
}

test("the line mounts on software graphics only, and Why? opens and closes the help", () => {
  const real = fakeDoc();
  assert.equal(mountNoCardNote("ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 Ti Direct3D11)", real.doc), false);
  assert.equal(real.line.hidden, true);
  const { line, doc } = fakeDoc();
  assert.equal(mountNoCardNote("ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)", doc), true);
  assert.equal(line.hidden, false);
  const [, why, help] = line.kids as any[];
  assert.equal(help.hidden, true);
  assert.equal(why.attrs["aria-controls"], help.id);
  why.listeners.click();
  assert.equal(help.hidden, false);
  assert.equal(why.attrs["aria-expanded"], "true");
  why.listeners.click();
  assert.equal(help.hidden, true);
  assert.equal(why.attrs["aria-expanded"], "false");
});

test("index.html has the line's place, hidden until the page finds software graphics", () => {
  const html = readFileSync(fileURLToPath(new URL("../index.html", import.meta.url)), "utf8");
  assert.match(html, /<p class="fine" id="t-nocard" hidden><\/p>/);
});
