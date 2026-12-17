/**
 * A line on the title for a browser that draws without a graphics card (software graphics).
 *
 * Why (17 Dec 2026): measured in John's own Chrome, the live title reported "Microsoft Basic Render
 * Driver": Windows was drawing the sea on the processor, not on his GTX 1660 Ti. The title was on Low
 * at about 30 frames a second with freezes of 0.4 to 1 s, and nothing on the page said why. A player
 * can't guess that from a slow sea, and it is nearly always something they can fix. See
 * docs/qa/title-load-2026-11.md.
 */

/**
 * Names WebGL gives for drawing on the processor. Chrome on Windows gives "Microsoft Basic Render
 * Driver" (it has used Windows' own software drawing since it dropped SwiftShader there in 2025):
 * with graphics acceleration off, after the graphics process has crashed too often, or when Windows
 * has no card to offer. SwiftShader and llvmpipe are the same thing in other browsers and on Linux.
 * The one pattern for the whole game: atmosphere.ts steps the look down on it too.
 */
export const SOFTWARE_GPU = /swiftshader|llvmpipe|software|basic render/i;

/** Whether a graphics name (WebGL's unmasked renderer) is software drawing. */
export function isNoCard(gpu: string): boolean {
  return SOFTWARE_GPU.test(gpu);
}

export const NO_CARD_LINE = "Drawing without a graphics card, so the sea runs slowly.";

/** What to do about it, in plain words, likeliest first. "acceleration" finds the setting in Chrome, Edge and Firefox. */
export const NO_CARD_HELP =
  'If this computer has a graphics card, the browser isn\'t using it. In the browser\'s settings, search for "acceleration", ' +
  "turn it on and relaunch. If it is on already, close every browser window and open it again. " +
  "A missing driver for the card, or using the computer over Remote Desktop, can cause it too.";

/**
 * Shows the line under the title's menu, with a "Why?" that opens the help. On a desktop it takes
 * the place of the "Free and open source" line; on a phone or a short window, where that line is
 * already hidden, it is an added line. The help opens as a small panel just above the line, so the menu never grows (index.html). Does nothing on a real graphics card, or when
 * the title's markup isn't there.
 */
export function mountNoCardNote(gpu: string, doc: Document = document): boolean {
  const el = doc.getElementById("t-nocard");
  if (!isNoCard(gpu) || !el) return false;
  const why = doc.createElement("button");
  why.type = "button";
  why.textContent = "Why?";
  why.setAttribute("aria-expanded", "false");
  const help = doc.createElement("span");
  help.className = "help";
  help.hidden = true;
  help.id = "t-nocard-help";
  help.textContent = NO_CARD_HELP;
  why.setAttribute("aria-controls", help.id);
  why.addEventListener("click", () => {
    help.hidden = !help.hidden;
    why.setAttribute("aria-expanded", String(!help.hidden));
  });
  el.replaceChildren(`${NO_CARD_LINE} `, why, help);
  el.hidden = false;
  return true;
}
