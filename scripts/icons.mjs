#!/usr/bin/env node
// Generates icons/icon{16,32,48,128}.png from the SVG below (an eye with a
// slash, the common "hide" symbol, on a teal tile). The 128px icon keeps the
// 16px transparent margin Chrome Web Store asks for; small sizes use thicker
// strokes so they stay legible in the toolbar.
//
// Needs Playwright with Chromium (not a project dependency):
//   npm install --no-save playwright && npx playwright install chromium
//   npm run icons
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)("playwright"));
} catch {
  console.error(
    "✖ Playwright is not installed. Run:\n" +
      "  npm install --no-save playwright && npx playwright install chromium"
  );
  process.exit(1);
}

/**
 * Icon size -> transparent margin (px) around the tile, stroke width (in the
 * 96-unit space) and pupil radius (0 = none: at 16px it blurs into the slash).
 */
const SIZES = {
  16: { margin: 0, stroke: 11, pupil: 0 },
  32: { margin: 1, stroke: 9, pupil: 15 },
  48: { margin: 2, stroke: 8, pupil: 15 },
  128: { margin: 16, stroke: 7, pupil: 15 },
};

/** The artwork, drawn in a 96×96 box. */
function svg(size, stroke, pupil) {
  const gap = stroke + 6; // clear space around the slash
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 96 96">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2dd4bf"/>
      <stop offset="1" stop-color="#0f766e"/>
    </linearGradient>
    <mask id="cut">
      <rect width="96" height="96" fill="#fff"/>
      <line x1="22" y1="22" x2="74" y2="74" stroke="#000" stroke-width="${gap}" stroke-linecap="round"/>
    </mask>
  </defs>
  <rect width="96" height="96" rx="22" fill="url(#bg)"/>
  <g mask="url(#cut)" fill="none" stroke="#fff" stroke-width="${stroke}" stroke-linejoin="round">
    <path d="M14 48 C25 30 37 25 48 25 C59 25 71 30 82 48 C71 66 59 71 48 71 C37 71 25 66 14 48 Z"/>
    ${pupil ? `<circle cx="48" cy="48" r="${pupil}" fill="#fff" stroke="none"/>` : ""}
  </g>
  <line x1="22" y1="22" x2="74" y2="74" stroke="#fff" stroke-width="${stroke}" stroke-linecap="round"/>
</svg>`;
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const [size, { margin, stroke, pupil }] of Object.entries(SIZES).map(([s, v]) => [
    Number(s),
    v,
  ])) {
    const art = size - 2 * margin;
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<!doctype html><html><body style="margin:0;background:transparent">
        <div style="padding:${margin}px;width:${size}px;height:${size}px;box-sizing:border-box">
          ${svg(art, stroke, pupil)}
        </div></body></html>`
    );
    const png = await page.screenshot({ omitBackground: true });
    writeFileSync(join(ROOT, "icons", `icon${size}.png`), png);
    console.log(`✔ icons/icon${size}.png`);
  }
} finally {
  await browser.close();
}
