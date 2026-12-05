/**
 * An area drawn whole from the cartridge (level.ts): its field, (screens × 256) × 192 px, with the
 * area's own background CHR halves (R0/R1) and palette (read from CHR ROM, `$BA/$BB`).
 *   node --experimental-strip-types --no-warnings src/render.ts [area …]   → out/levels/area-NN.png
 * (src/experiments/draw-areas.ts draws every one.)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { areaAt, chr, decodeMap, tileOffset, type Area, type MapData } from './level.ts';

/** The RGBA picture of a decoded map under the area's CHR banks and palette. */
export function draw(a: Area, m: MapData = decodeMap(a)) {
  const w = m.w * 8;
  const h = m.h * 8;
  const px = new Uint32Array(w * h);
  for (let ty = 0; ty < m.h; ty++)
    for (let tx = 0; tx < m.w; tx++) {
      const i = ty * m.w + tx;
      const base = tileOffset(a, m.tiles[i]);
      const g = m.pal[i];
      for (let r = 0; r < 8; r++) {
        const lo = chr[base + r];
        const hi = chr[base + r + 8];
        for (let c = 0; c < 8; c++) {
          const v = ((lo >> (7 - c)) & 1) | (((hi >> (7 - c)) & 1) << 1);
          px[(ty * 8 + r) * w + tx * 8 + c] = NES_RGB[(v ? a.palette[g * 4 + v] : a.palette[0]) & 0x3f];
        }
      }
    }
  return { w, h, px };
}

export const areaFile = (id: number) => `area-${String(id).padStart(2, '0')}.png`;

export function writeArea(id: number, dir = 'out/levels') {
  const a = areaAt(id);
  const { w, h, px } = draw(a);
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/${areaFile(id)}`, encodePng(px, w, h, 1));
  return { a, w, h };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const id of process.argv.slice(2).map(Number)) {
    const { a, w, h } = writeArea(id);
    console.log(`area ${id}: ${a.screens} screens, ${w}×${h}`);
  }
}
