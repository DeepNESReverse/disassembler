/**
 * Every area's map drawn whole from the cartridge (level.ts) → out/levels/area-<nn>.png: each page's
 * tiles from its screen's row table, its four 1 KB background CHR banks (the screen record's bytes
 * 5-8, MMC3 R2-R5 at $1000), the quarters from its attribute table, and the background palette the
 * PPU holds on a frame of the run inside the area (`LOOK`). Special screens (another builder, STATUS
 * §4) and pages the list has no byte for are left black here.
 *   node --experimental-strip-types --no-warnings src/render.ts [area …]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { Run } from './run.ts';
import { CHR, areaMap, areaTile, areaPalette, pageChr, type AreaMap } from './level.ts';

/** A movie frame in play in each area (STATUS §2: the area cell, the stills), by area. */
export const LOOK = [1000, 6000, 9400, 11000, 14850, 16000, 21000, 23000, 23500, 24200, 25000, 26000, 29000, 32200, 33000];

export function drawArea(m: AreaMap, palette: Uint8Array) {
  const width = m.cols * 256;
  const height = m.rows * 240;
  const pixels = new Uint32Array(width * height).fill(0xff000000);
  for (let ty = 0; ty < m.rows * 30; ty++) {
    for (let tx = 0; tx < m.cols * 32; tx++) {
      const tile = areaTile(m, tx, ty);
      if (tile < 0) continue;
      const banks = pageChr(m, tx, ty);
      const q = areaPalette(m, tx, ty);
      const base = banks[tile >> 6] * 0x400 + (tile & 63) * 16;
      for (let y = 0; y < 8; y++) {
        const lo = CHR[base + y];
        const hi = CHR[base + y + 8];
        for (let x = 0; x < 8; x++) {
          const c = ((lo >> (7 - x)) & 1) | (((hi >> (7 - x)) & 1) << 1);
          const index = c ? palette[q * 4 + c] : palette[0];
          pixels[(ty * 8 + y) * width + tx * 8 + x] = NES_RGB[index & 0x3f];
        }
      }
    }
  }
  return { width, height, pixels };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = process.argv.slice(2).map(Number);
  mkdirSync('out/levels', { recursive: true });
  const run = new Run();
  for (let area = 0; area < LOOK.length; area++) {
    if (want.length && !want.includes(area)) continue;
    if (run.frame > LOOK[area]) continue;
    run.to(LOOK[area]);
    const m = areaMap(area);
    const { width, height, pixels } = drawArea(m, run.m.ppu.palette.slice());
    writeFileSync(`out/levels/area-${String(area).padStart(2, '0')}.png`, encodePng(pixels, width, height, 1));
    console.log(`area ${area}: ${m.cols} × ${m.rows} pages (${m.pages.map((p) => p.toString(16)).join(' ')}), ${width} × ${height} px`);
  }
}
