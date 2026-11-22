/**
 * Every part of every round drawn whole from the cartridge (level.ts) → out/levels/part-<nn>.png: the
 * playfield's 20 tile rows, each screen's blocks and metatiles, the header's two 2 KB background CHR
 * banks, and the background palette the PPU holds on a frame of play in the part (`LOOK`: the header's
 * palette but for one cycling colour, and round 1-3's header palette is all black, STATUS §4).
 *   node --experimental-strip-types --no-warnings src/render.ts [part …]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { CHR, ROWS, drawnTile, partOf, partPalette, type Part } from './level.ts';
import { Run } from './run.ts';

export const PARTS_ALL = 15;
/** A movie frame in play in each part (STATUS §2), whose background palette the map is drawn with. */
export const LOOK = [1000, 3000, 4600, 6000, 8000, 10500, 13500, 15000, 16400, 18000, 19000, 21000, 24500, 27000, 28500];

/** Draw a tile of `bank`s (four 1 KB) into `pixels` (width `w`) at (px, py). */
export function drawTile(pixels: Uint32Array, w: number, px: number, py: number, banks: number[], tile: number, palette: ArrayLike<number>, q: number) {
  const base = banks[tile >> 6] * 0x400 + (tile & 63) * 16;
  for (let y = 0; y < 8; y++) {
    const lo = CHR[base + y];
    const hi = CHR[base + y + 8];
    for (let x = 0; x < 8; x++) {
      const c = ((lo >> (7 - x)) & 1) | (((hi >> (7 - x)) & 1) << 1);
      const index = c ? palette[q * 4 + c] : palette[0];
      pixels[(py + y) * w + px + x] = NES_RGB[index & 0x3f];
    }
  }
}

export function drawPart(p: Part, palette: ArrayLike<number> = p.palette) {
  const width = p.screens.length * 256;
  const height = ROWS * 8;
  const pixels = new Uint32Array(width * height).fill(0xff000000);
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < width / 8; tx++) {
      const tile = drawnTile(p, tx, ty);
      if (tile >= 0) drawTile(pixels, width, tx * 8, ty * 8, p.chr, tile, palette, partPalette(p, tx, ty));
    }
  }
  return { width, height, pixels };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = process.argv.slice(2).map(Number);
  mkdirSync('out/levels', { recursive: true });
  const run = new Run();
  for (let n = 0; n < PARTS_ALL; n++) {
    if (want.length && !want.includes(n)) continue;
    const p = partOf(n);
    run.to(LOOK[n]);
    const { width, height, pixels } = drawPart(p, run.m.ppu.palette.slice(0, 16));
    writeFileSync(`out/levels/part-${String(n).padStart(2, '0')}.png`, encodePng(pixels, width, height, 1));
    console.log(`part ${n} (round ${p.round + 1}-${p.part + 1}): screens ${p.screens.map((s) => s.toString(16)).join(' ')}, flags ${p.flags.toString(16)}, chr ${p.chr.map((c) => c.toString(16)).join(' ')}, ${width} × ${height} px`);
  }
}
