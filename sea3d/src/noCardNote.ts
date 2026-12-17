/**
 * A line on the title for a browser that draws without a graphics card (software graphics).
 *
 * Why (17 Dec 2026): measured in John's own Chrome, the live title reported "Microsoft Basic Render
 * Driver": Windows was drawing the sea on the processor, not on his GTX 1660 Ti. The title was on Low
 * at about 30 frames a second with freezes of 0.4 to 1 s, and nothing on the page said why. A player
 * can't guess that from a slow sea, and it is nearly always something they can fix. See
 * docs/qa/title-load-2026-11.md.
 */

/** Which kind of software drawing a graphics name is, or null for a real graphics card. */
export type NoCardKind = "windows" | "browser";

/**
 * `gpu` is WebGL's unmasked renderer name. "Microsoft Basic Render Driver" is Windows itself with no
 * card to offer (Remote Desktop, or the card's driver missing); SwiftShader, llvmpipe and the like
 * are the browser (or Linux) drawing on the processor, most often with graphics acceleration off.
 */
export function noCardKind(gpu: string): NoCardKind | null {
  if (/basic render/i.test(gpu)) return "windows";
  if (/swiftshader|llvmpipe|software/i.test(gpu)) return "browser";
  return null;
}

export const NO_CARD_LINE = "Drawing without a graphics card, so the sea runs slowly.";

/** What to do about it, in plain words: the likeliest cause for this kind first. */
export function noCardHelp(kind: NoCardKind): string {
  const setting = 'In the browser\'s settings, search for "graphics acceleration", turn it on and relaunch.';
  const windows = "Windows isn't giving this browser a graphics card. That happens over Remote Desktop, or when the card's driver is missing.";
  return kind === "windows"
    ? `${windows} If neither is the case: ${setting.charAt(0).toLowerCase()}${setting.slice(1)}`
    : `If this computer has a graphics card, the browser isn't using it. ${setting}`;
}

/**
 * Shows the line under the title's menu, in place of the "Free and open source" line (so the menu
 * keeps its height), with a "Why?" that opens the help. Does nothing on a real graphics card, or when
 * the title's markup isn't there.
 */
export function mountNoCardNote(gpu: string, doc: Document = document): boolean {
  const kind = noCardKind(gpu);
  const el = doc.getElementById("t-nocard");
  if (!kind || !el) return false;
  const why = doc.createElement("button");
  why.type = "button";
  why.textContent = "Why?";
  why.setAttribute("aria-expanded", "false");
  const help = doc.createElement("span");
  help.className = "help";
  help.hidden = true;
  help.textContent = noCardHelp(kind);
  why.addEventListener("click", () => {
    help.hidden = !help.hidden;
    why.setAttribute("aria-expanded", String(!help.hidden));
  });
  el.replaceChildren(`${NO_CARD_LINE} `, why, help);
  el.hidden = false;
  return true;
}
