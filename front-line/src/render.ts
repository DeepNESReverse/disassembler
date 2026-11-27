/**
 * The whole field drawn from the cartridge (level.ts): out/levels/field.png, 512 × 3 840 px, the
 * fort at the top, the start at the bottom; and out/levels/field.json (tiles and palette numbers,
 * for the maps page and the check).
 *   node --experimental-strip-types --no-warnings src/render.ts
 *
 * The background takes its tiles from the pattern table at `$1000` (PPUCTRL `$B0/$B2` in play) and
 * its palette from `$E8EF` (16 bytes, laid at `$3F00` as the round starts: the same on every frame
 * of the run, `src/experiments/palettes.ts`).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { COLS, chr, field, prg } from './level.ts';

export const PALETTE = prg.subarray(0xe8ef & 0x3fff, (0xe8ef & 0x3fff) + 16);
const BG = 0x1000;

const { tiles, pals, height } = field();
const W = COLS * 8;
const H = height * 8;
const img = new Int32Array(W * H);
for (let ty = 0; ty < height; ty++)
  for (let tx = 0; tx < COLS; tx++) {
    const t = tiles[ty * COLS + tx];
    const p = pals[ty * COLS + tx];
    for (let y = 0; y < 8; y++) {
      const lo = chr[BG + t * 16 + y];
      const hi = chr[BG + t * 16 + 8 + y];
      for (let x = 0; x < 8; x++) {
        const v = ((lo >> (7 - x)) & 1) | (((hi >> (7 - x)) & 1) << 1);
        img[(ty * 8 + y) * W + tx * 8 + x] = NES_RGB[PALETTE[v ? p * 4 + v : 0] & 0x3f];
      }
    }
  }
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/field.png', encodePng(img, W, H, 1));
writeFileSync('out/levels/field.json', JSON.stringify({ cols: COLS, rows: height, tiles: [...tiles], pals: [...pals] }));
console.log(`out/levels/field.png ${W}×${H}`);
