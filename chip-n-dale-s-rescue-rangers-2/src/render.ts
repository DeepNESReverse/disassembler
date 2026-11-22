/**
 * The areas drawn whole from the cartridge (level.ts). A stage's areas share one 8 × 8 grid of
 * screens (STATUS §4); each screen is drawn with a look — the block set, the background CHR bank
 * and the palette of an area header — and the block list of the area that owns the row.
 *   node --experimental-strip-types --no-warnings src/render.ts   -> out/levels/<n>.png (maps.ts' levels)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { area, block, blockList, chr, screenBlock, type Area } from './level.ts';
import { readOwners } from './looks.ts';
import { LEVELS, cropOf, firstHeader } from './maps.ts';

export interface Look {
  set: number;
  bgChr: number;
  palette: number[];
}

export const lookOf = (a: Area): Look => ({ set: a.set, bgChr: a.bgChr, palette: a.palette });

/** The block at grid cell `cell`, block column `c`, row `r`, with the block list's changes `extra`. */
export function blockAt(a: Area, cell: number, c: number, r: number, extra?: Map<number, number>): number {
  const s = a.cells[cell];
  if (s < 0) return -1;
  const col = (cell & 7) * 16 + c;
  return extra?.get(((cell >> 3) * 16 + r) * 128 + col) ?? screenBlock(s, c, r);
}

/** The block list's blocks of an area, laid on the grid row it starts in: key (row16 × 128 + col). */
export function listBlocks(a: Area, gridRow = a.startRow): Map<number, number> {
  const m = new Map<number, number>();
  for (const e of blockList(a)) m.set((gridRow * 16 + e.row) * 128 + e.col, e.block);
  return m;
}

/** Draws block `b` of look `look` at (x, y) of an RGB image of width `w`. */
export function drawBlock(rgba: Int32Array, w: number, x: number, y: number, look: Look, b: number) {
  const { tiles, palette } = block(look.set, b);
  const base = look.bgChr * 0x1000;
  tiles.forEach((t, i) => {
    const ox = x + (i & 1) * 8;
    const oy = y + (i >> 1) * 8;
    const at = base + t * 16;
    for (let r = 0; r < 8; r++) {
      const lo = chr[at + r];
      const hi = chr[at + r + 8];
      for (let c = 0; c < 8; c++) {
        const v = ((lo >> (7 - c)) & 1) | (((hi >> (7 - c)) & 1) << 1);
        rgba[(oy + r) * w + ox + c] = NES_RGB[look.palette[v ? palette * 4 + v : 0] & 0x3f];
      }
    }
  });
}

/** A whole grid (8 × 8 screens of 256 × 240), each cell with `lookFor(cell)`; empty cells transparent. */
export function renderGrid(a: Area, lookFor: (cell: number) => Look | undefined, extra?: Map<number, number>) {
  const width = 8 * 256;
  const height = 8 * 240;
  const rgba = new Int32Array(width * height).fill(-1);
  for (let cell = 0; cell < 64; cell++) {
    const look = lookFor(cell);
    if (a.cells[cell] < 0 || !look) continue;
    for (let r = 0; r < 15; r++)
      for (let c = 0; c < 16; c++) drawBlock(rgba, width, (cell & 7) * 256 + c * 16, (cell >> 3) * 240 + r * 16, look, blockAt(a, cell, c, r, extra));
  }
  return { rgba, width, height };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // Each page level: its grid cut to the cells with a screen, each cell drawn with its owner's look
  // (looks.ts) and the block list where the run laid it (src/experiments/list-places.ts); an area the
  // run never plays gets its list in the row (or column) it starts in.
  const owners = readOwners();
  const places: Record<string, Record<string, number>> = JSON.parse(readFileSync('out/levels/list-places.json', 'utf8'));
  mkdirSync('out/levels', { recursive: true });
  LEVELS.forEach((l, i) => {
    const a = area(firstHeader(l.grid));
    const o = owners[l.grid.toString(16)];
    const extra = new Map<number, number>();
    for (const h of new Set(Object.values(o))) {
      const p = places[h.toString(16)];
      if (p) for (const [k, b] of Object.entries(p)) {
        const [col, row] = k.split(',').map(Number);
        if (o[(row >> 4) * 8 + (col >> 4)] === h) extra.set(row * 128 + col, b);
      }
      else for (const [k, b] of listBlocks(area(h))) if (o[(k >> 11) * 8 + ((k & 127) >> 4)] === h) extra.set(k, b);
    }
    const { rgba, width } = renderGrid(a, (c) => (o[c] === undefined ? undefined : lookOf(area(o[c]))), extra);
    const { ox, oy, w, h } = cropOf(l.grid);
    const cut = new Int32Array(w * h);
    for (let y = 0; y < h; y++) cut.set(rgba.subarray((oy + y) * width + ox, (oy + y) * width + ox + w), y * w);
    writeFileSync(`out/levels/${i + 1}.png`, encodePng(cut, w, h, 1));
    console.log(`${i + 1} ${l.label}: ${w} × ${h}, ${extra.size} list blocks`);
  });
}
