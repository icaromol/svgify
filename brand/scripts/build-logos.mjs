// Builds every logo, favicon and proposal render from the block data below.
// Run from the repo root: node brand/scripts/build-logos.mjs
// PNGs need Playwright's Chromium (pnpm exec playwright install chromium).

import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = fileURLToPath(new URL("../../", import.meta.url));
const black = "#0f1115";
const white = "#ffffff";

// 7 x 7 grid. The solid blocks are the vector stroke; the fading blocks are the
// raster it is traced from.
const MARK_A = [
  // solid diagonal, bottom-left to top-right
  [0, 6],
  [1, 5],
  [2, 4],
  [3, 3],
  [4, 2],
  [5, 1],
  [6, 0],
  // fading pixels above the stroke (x + y = 5)
  [0, 5, 0.34],
  [1, 4, 0.34],
  [2, 3, 0.34],
  [3, 2, 0.34],
  [4, 1, 0.34],
  [5, 0, 0.34],
  // fading pixels further out (x + y = 4)
  [0, 4, 0.2],
  [1, 3, 0.2],
  [2, 2, 0.2],
  [3, 1, 0.2],
  [4, 0, 0.2],
];

// 7 x 7 grid. Pixels dissolve into one clean solid shape on the right.
const MARK_B = [
  // the clean vector shape on the right
  [5, 3],
  [6, 3],
  [5, 4],
  [6, 4],
  // pixels condensing toward it, fading with distance
  [4, 3, 0.66],
  [4, 4, 0.66],
  [3, 3, 0.5],
  [3, 4, 0.5],
  [2, 3, 0.34],
  [2, 4, 0.34],
  [1, 3, 0.2],
  [1, 4, 0.2],
  [0, 3, 0.15],
  [0, 4, 0.15],
];

// 5 x 8 pixel letterforms for "Svgify": cap height rows 0-6, descender row 7.
const FONT = {
  S: ["01110", "10001", "10000", "01110", "00001", "10001", "01110", "00000"],
  v: ["00000", "00000", "10001", "10001", "10001", "01010", "00100", "00000"],
  g: ["00000", "00000", "01110", "10001", "10001", "01111", "00001", "01110"],
  i: ["00100", "00000", "00100", "00100", "00100", "00100", "00100", "00000"],
  f: ["00110", "01000", "11100", "01000", "01000", "01000", "01000", "00000"],
  y: ["00000", "00000", "10001", "10001", "10001", "01111", "00001", "01110"],
};

const WORD = "Svgify";
const GLYPH_W = 5;
const GLYPH_H = 8;
const GLYPH_GAP = 1;
const WORD_W = WORD.length * GLYPH_W + (WORD.length - 1) * GLYPH_GAP;

function rects(cells) {
  return cells
    .map(([x, y, opacity]) => {
      const alpha =
        opacity === undefined || opacity === 1
          ? ""
          : ` fill-opacity="${opacity}"`;
      return `<rect x="${x}" y="${y}" width="1" height="1"${alpha}/>`;
    })
    .join("");
}

function wordRects(color) {
  let out = "";
  WORD.split("").forEach((letter, index) => {
    const glyph = FONT[letter];
    if (!glyph) throw new Error(`No glyph for ${letter}`);
    const offset = index * (GLYPH_W + GLYPH_GAP);
    glyph.forEach((row, y) => {
      row.split("").forEach((cell, x) => {
        if (cell === "1")
          out += `<rect x="${offset + x}" y="${y}" width="1" height="1"/>`;
      });
    });
  });
  return `<g fill="${color}">${out}</g>`;
}

function markSvg(cells, color, label) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 7 7" role="img" aria-label="${label}"><title>${label}</title><g shape-rendering="crispEdges" fill="${color}">${rects(cells)}</g></svg>\n`;
}

function horizontalSvg(cells, color, label) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${7 + 2 + WORD_W} 8" role="img" aria-label="${label}"><title>${label}</title><g shape-rendering="crispEdges" fill="${color}">${rects(cells)}</g>${wordRects(color).replace(`<g fill="${color}">`, `<g fill="${color}" transform="translate(${7 + 2} 0)">`)}</svg>\n`;
}

function stackedSvg(cells, color, label) {
  const markX = (WORD_W - 7) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WORD_W} ${7 + 2 + GLYPH_H}" role="img" aria-label="${label}"><title>${label}</title><g shape-rendering="crispEdges" fill="${color}" transform="translate(${markX} 0)">${rects(cells)}</g><g transform="translate(0 ${7 + 2})">${wordRects(color)}</g></svg>\n`;
}

// Simplified 4 x 4 mark for the favicon; black on light, white on dark.
const FAVICON = [
  [0, 3],
  [1, 2],
  [2, 1],
  [3, 0],
  [0, 2, 0.34],
  [1, 3, 0.34],
];

function faviconSvg() {
  const body = rects(FAVICON);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4" role="img" aria-label="Svgify"><title>Svgify</title><style>g{fill:#0f1115}@media (prefers-color-scheme:dark){g{fill:#ffffff}}</style><g shape-rendering="crispEdges">${body}</g></svg>\n`;
}

function tileSvg(size, radius, pad) {
  const scale = (size - 2 * pad) / 4;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="${black}"/><g transform="translate(${pad} ${pad}) scale(${scale})" shape-rendering="crispEdges" fill="${white}">${rects(FAVICON)}</g></svg>`;
}

async function png(browser, svg, size, file) {
  const page = await browser.newPage({
    viewport: { width: size, height: size },
  });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block}</style>${svg}`,
  );
  await page.screenshot({ path: file, omitBackground: true });
  await page.close();
}

async function main() {
  const logos = `${root}brand/logos`;
  const favicon = `${root}brand/favicon`;
  const proposals = `${root}brand/proposals`;
  await mkdir(logos, { recursive: true });
  await mkdir(favicon, { recursive: true });
  await mkdir(proposals, { recursive: true });

  await writeFile(
    `${logos}/mark-black.svg`,
    markSvg(MARK_A, black, "Svgify mark"),
  );
  await writeFile(
    `${logos}/mark-white.svg`,
    markSvg(MARK_A, white, "Svgify mark"),
  );
  await writeFile(
    `${logos}/logo-horizontal-black.svg`,
    horizontalSvg(MARK_A, black, "Svgify"),
  );
  await writeFile(
    `${logos}/logo-horizontal-white.svg`,
    horizontalSvg(MARK_A, white, "Svgify"),
  );
  await writeFile(
    `${logos}/logo-stacked-black.svg`,
    stackedSvg(MARK_A, black, "Svgify"),
  );
  await writeFile(
    `${logos}/logo-stacked-white.svg`,
    stackedSvg(MARK_A, white, "Svgify"),
  );

  await writeFile(
    `${proposals}/proposal-a.svg`,
    markSvg(MARK_A, black, "Svgify mark, proposal A"),
  );
  await writeFile(
    `${proposals}/proposal-b.svg`,
    markSvg(MARK_B, black, "Svgify mark, proposal B"),
  );

  await writeFile(`${favicon}/favicon.svg`, faviconSvg());

  const browser = await chromium.launch();
  await png(browser, tileSvg(16, 4, 3), 16, `${favicon}/icon-16.png`);
  await png(browser, tileSvg(32, 7, 6), 32, `${favicon}/icon-32.png`);
  await png(browser, tileSvg(48, 11, 9), 48, `${favicon}/icon-48.png`);
  await png(
    browser,
    tileSvg(180, 0, 32),
    180,
    `${favicon}/apple-touch-icon-180.png`,
  );
  await png(browser, tileSvg(192, 0, 34), 192, `${favicon}/icon-192.png`);
  await png(browser, tileSvg(512, 0, 92), 512, `${favicon}/icon-512.png`);

  const a = markSvg(MARK_A, "currentColor", "Proposal A");
  const b = markSvg(MARK_B, "currentColor", "Proposal B");
  const sheet = `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
    body{margin:0;font:14px/1.4 system-ui,sans-serif;color:#0f1115;background:#fff}
    section{display:grid;grid-template-columns:1fr 1fr;gap:32px;padding:32px}
    .dark{background:#0f1115;color:#f2f3f5}
    figure{margin:0;display:grid;gap:12px;justify-items:center}
    .big{width:220px;height:220px}
    .small{width:32px;height:32px}
    .row{display:flex;align-items:center;gap:16px}
    figcaption{font-size:12px;letter-spacing:.06em;text-transform:uppercase;opacity:.7}
  </style></head><body>
  <section><figure><div class="big">${a}</div><figcaption>Proposal A, 220 px</figcaption></figure><figure><div class="big">${b}</div><figcaption>Proposal B, 220 px</figcaption></figure></section>
  <section class="dark"><figure><div class="big">${a}</div><figcaption>Proposal A, 220 px</figcaption></figure><figure><div class="big">${b}</div><figcaption>Proposal B, 220 px</figcaption></figure></section>
  <section><figure><div class="row"><div class="small">${a}</div><div class="small">${b}</div></div><figcaption>At 32 px</figcaption></figure><figure><div class="row"><div class="small">${a}</div><div class="small">${b}</div></div><figcaption>At 32 px</figcaption></figure></section>
  </body></html>`;
  const page = await browser.newPage({ viewport: { width: 760, height: 900 } });
  await page.setContent(sheet);
  await page.screenshot({ path: `${proposals}/render.png`, fullPage: true });
  await page.close();
  await browser.close();

  console.log("Wrote brand/logos, brand/favicon and brand/proposals");
}

await main();
