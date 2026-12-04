/**
 * Every floor drawn whole from the cartridge (level.ts): `out/levels/floor-<k>.png`, 1:1, the
 * blocks with their tiles from CHR bank `chrBank` (the $1000 half) and the record's palette.
 *   node --experimental-strip-types --no-warnings src/render.ts [k …]   (none: every floor)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { FLOORS, blockAt, blockPalette, blockTiles, chr, floor, paletteOf, type Floor } from './level.ts';

/** Pixels of a floor: its 8 × 8 tiles with the colours (palette indices, 0-63) as the PPU would draw them. */
export function drawFloor(f: Floor, palette = paletteOf(f)) {
  const w = f.w * 16;
  const h = f.h * 16;
  const idx = new Uint8Array(w * h);
  for (let by = 0; by < f.h; by++)
    for (let bx = 0; bx < f.w; bx++) {
      const t4 = blockTiles(f, blockAt(f, bx, by));
      const g = blockPalette(f, bx, by);
      t4.forEach((t, q) => {
        const base = f.chrBank * 0x1000 + t * 16;
        const x0 = bx * 16 + (q & 1) * 8;
        const y0 = by * 16 + (q >> 1) * 8;
        for (let r = 0; r < 8; r++) {
          const lo = chr[base + r];
          const hi = chr[base + r + 8];
          for (let c = 0; c < 8; c++) {
            const v = ((lo >> (7 - c)) & 1) | (((hi >> (7 - c)) & 1) << 1);
            idx[(y0 + r) * w + x0 + c] = (v ? palette[g * 4 + v] : palette[0]) & 0x3f;
          }
        }
      });
    }
  return { w, h, idx };
}

export const toRgb = (idx: Uint8Array) => Uint32Array.from(idx, (i) => NES_RGB[i]);

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  const want = process.argv.slice(2).map(Number);
  for (let k = 0; k < FLOORS; k++) {
    if (want.length && !want.includes(k)) continue;
    const f = floor(k);
    const { w, h, idx } = drawFloor(f);
    writeFileSync(`out/levels/floor-${k}.png`, encodePng(toRgb(idx), w, h, 1));
    console.log(`floor ${k}: bank ${f.bank}, chr ${f.chrBank}, ${f.wScreens}×${f.hScreens} screens, ${w}×${h} px`);
  }
}
