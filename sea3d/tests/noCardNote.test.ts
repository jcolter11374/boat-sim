// The title's "drawing without a graphics card" line (src/noCardNote.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { noCardHelp, noCardKind } from "../src/noCardNote";

test("the name John's Chrome gave on 17 Dec 2026 is Windows drawing without a card", () => {
  assert.equal(noCardKind("ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)"), "windows");
});

test("SwiftShader and llvmpipe are the browser drawing on the processor", () => {
  assert.equal(noCardKind("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)"), "browser");
  assert.equal(noCardKind("llvmpipe (LLVM 15.0.7, 256 bits)"), "browser");
});

test("a real graphics card gets no line", () => {
  assert.equal(noCardKind("ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 Ti (0x00002182) Direct3D11 vs_5_0 ps_5_0, D3D11)"), null);
  assert.equal(noCardKind("Apple M2"), null);
  assert.equal(noCardKind(""), null);
});

test("the help names the likeliest cause first, and always the browser setting", () => {
  assert.match(noCardHelp("windows"), /^Windows isn't giving this browser a graphics card\..*Remote Desktop.*graphics acceleration/);
  assert.match(noCardHelp("browser"), /^If this computer has a graphics card.*graphics acceleration/);
});

test("index.html has the line's place, hidden until the page finds software graphics", () => {
  const html = readFileSync(fileURLToPath(new URL("../index.html", import.meta.url)), "utf8");
  assert.match(html, /<p class="fine" id="t-nocard" hidden><\/p>/);
});
