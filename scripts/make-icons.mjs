// Renders build/icon.svg to PNGs with Chromium (Playwright) and packs a multi-size .ico.
import { createRequire } from 'node:module';
// Playwright is not a project dependency: run with NODE_PATH pointing at a global install.
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync, writeFileSync } from 'node:fs';

const svg = readFileSync('build/icon.svg', 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage();
const sizes = [16, 24, 32, 48, 64, 128, 256];
const pngs = {};
for (const s of [...sizes, 512]) {
  await page.setViewportSize({ width: s, height: s });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('width="1024" height="1024"', `width="${s}" height="${s}"`)}</body></html>`);
  pngs[s] = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: s, height: s } });
}
await browser.close();
writeFileSync('build/icon.png', pngs[512]);

// ICO container with embedded PNG images (supported since Windows Vista).
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
const entries = [];
let offset = 6 + 16 * sizes.length;
for (const s of sizes) {
  const e = Buffer.alloc(16);
  e.writeUInt8(s >= 256 ? 0 : s, 0);
  e.writeUInt8(s >= 256 ? 0 : s, 1);
  e.writeUInt8(0, 2);
  e.writeUInt8(0, 3);
  e.writeUInt16LE(1, 4);
  e.writeUInt16LE(32, 6);
  e.writeUInt32LE(pngs[s].length, 8);
  e.writeUInt32LE(offset, 12);
  offset += pngs[s].length;
  entries.push(e);
}
writeFileSync('build/icon.ico', Buffer.concat([header, ...entries, ...sizes.map((s) => pngs[s])]));
console.log('icons written: build/icon.png, build/icon.ico');
