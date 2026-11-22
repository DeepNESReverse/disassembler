/**
 * Every stage drawn whole from the cartridge (level.ts) -> out/levels/stage-<n>.png: the stage's screens
 * at their grid places, each 256 × 240, with the background CHR bank of its header (or its door's)
 * and the palette `$EDF1` gives that screen (level.ts paletteOf). Empty cells stay transparent.
 *   node --experimental-strip-types --no-warnings src/render.ts [stage …]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { chrBank, palette, paletteOf, stage, STAGES, tileOfCell, type Cell, type Stage } from './level.ts';

/** The 16 colours a cell is drawn with. */
export function cellPalette(st: number, c: Cell): number[] {
  if (c.via === 'door') return palette(c.bgPalette);
  const p = paletteOf(st, c.screen);
  return palette(p.p, p.mod);
}

/** Draw one cell into `rgba` (width `width`) at pixel (ox, oy). */
export function drawCell(st: number, c: Cell, rgba: Int32Array, width: number, ox: number, oy: number) {
  const pal = cellPalette(st, c);
  const chr = chrBank(c.bgChr);
  for (let ty = 0; ty < 30; ty++)
    for (let tx = 0; tx < 32; tx++) {
      const t = tileOfCell(c, tx, ty);
      const at = t.tile * 16;
      for (let y = 0; y < 8; y++) {
        const lo = chr[at + y];
        const hi = chr[at + y + 8];
        for (let k = 0; k < 8; k++) {
          const v = ((lo >> (7 - k)) & 1) | (((hi >> (7 - k)) & 1) << 1);
          rgba[(oy + ty * 8 + y) * width + ox + tx * 8 + k] = NES_RGB[pal[v ? t.palette * 4 + v : 0] & 0x3f];
        }
      }
    }
}

/** Pixels of a stage (0xRRGGBB, -1 = empty cell): cols × 256 by rows × 240. */
export function renderStage(s: Stage): { rgba: Int32Array; width: number; height: number } {
  const width = s.cols * 256;
  const height = s.rows * 240;
  const rgba = new Int32Array(width * height).fill(-1);
  for (const c of s.cells) drawCell(s.stage, c, rgba, width, c.col * 256, c.row * 240);
  return { rgba, width, height };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = new Set(process.argv.slice(2).map(Number));
  mkdirSync('out/levels', { recursive: true });
  for (let n = 0; n < STAGES; n++) {
    if (want.size && !want.has(n)) continue;
    const s = stage(n);
    const { rgba, width, height } = renderStage(s);
    writeFileSync(`out/levels/stage-${n}.png`, encodePng(rgba, width, height, 1));
    console.log(`stage ${n} ${s.name}: ${width} × ${height}, ${s.cells.length} screens`);
  }
}
