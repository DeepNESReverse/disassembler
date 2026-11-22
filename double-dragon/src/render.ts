/**
 * Every area's map drawn whole from the cartridge (level.ts) → out/levels/area-<k>.png: each page's
 * tiles from its screen's row table (row 0 at the bottom, STATUS §4), the area's background CHR bank,
 * the quarters from the screen's attributes, and the page's palette from the area's palette bytes.
 * Map rows are drawn bottom up too (the camera's y counts up, STATUS §4). `ALL=1` draws every byte of
 * the map, else only the pages `pagesOf` keeps.
 *   node --experimental-strip-types --no-warnings src/render.ts [area …]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { AREAS, CHR, area, screen, tileOf, quarterOf, palette, type Area } from './level.ts';
import { pagesOf } from './pages.ts';
import { special } from './special.ts';

export interface Drawn {
  width: number;
  height: number;
  pixels: Uint32Array;
  /** The leftmost page column and the bottom page row drawn. */
  col0: number;
  cols: number;
  rows: number;
}

/** Draw one page (a 32 × 30 tile screen) at pixel (ox, oy) of `pixels`. */
export function drawPage(
  pixels: Uint32Array,
  width: number,
  ox: number,
  oy: number,
  tile: (c: number, r: number) => number,
  quarter: (c: number, r: number) => number,
  chr: number,
  pal: number[],
) {
  for (let r = 0; r < 30; r++) {
    for (let c = 0; c < 32; c++) {
      const t = tile(c, r);
      const q = quarter(c, r);
      const base = chr * 0x1000 + t * 16;
      const py = oy + (29 - r) * 8;
      for (let y = 0; y < 8; y++) {
        const lo = CHR[base + y];
        const hi = CHR[base + y + 8];
        for (let x = 0; x < 8; x++) {
          const v = ((lo >> (7 - x)) & 1) | (((hi >> (7 - x)) & 1) << 1);
          pixels[(py + y) * width + ox + c * 8 + x] = NES_RGB[(v ? pal[q * 4 + v] : pal[0]) & 0x3f];
        }
      }
    }
  }
}

export function drawArea(a: Area, all = !!process.env.ALL): Drawn {
  const listed = a.pages.map((p, i) => (p >= 0 ? i : -1)).filter((i) => i >= 0);
  const keep = all && listed.length ? listed : pagesOf(a.k);
  const colsUsed = keep.map((i) => i % 8);
  const col0 = Math.min(...colsUsed);
  const cols = Math.max(...colsUsed) - col0 + 1;
  const rows = Math.max(...keep.map((i) => i >> 3)) + 1;
  const width = cols * 256;
  const height = rows * 240;
  const pixels = new Uint32Array(width * height).fill(0xff000000);
  if (!a.map) {
    const sp = special(a.k);
    drawPage(pixels, width, 0, 0, sp.tile, sp.quarter, a.chr, palette(a.pagePalettes[0]));
    return { width, height, pixels, col0, cols, rows };
  }
  for (const i of keep) {
    const s = screen(a.bank, a.pages[i]);
    const ox = ((i % 8) - col0) * 256;
    const oy = (rows - 1 - (i >> 3)) * 240;
    drawPage(pixels, width, ox, oy, (c, r) => tileOf(s, c, r), (c, r) => quarterOf(s, c, r), a.chr, palette(a.pagePalettes[i]));
  }
  return { width, height, pixels, col0, cols, rows };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = process.argv.slice(2).map(Number);
  mkdirSync('out/levels', { recursive: true });
  for (let k = 0; k < AREAS.length; k++) {
    if (want.length && !want.includes(k)) continue;
    const a = area(k);
    const d = drawArea(a);
    writeFileSync(`out/levels/area-${k}.png`, encodePng(d.pixels, d.width, d.height, 1));
    console.log(
      `area ${k} (${AREAS[k].join('.')}): bank ${a.bank} chr $${a.chr.toString(16)}, map ${a.pages.map((p) => (p < 0 ? '--' : p.toString(16).padStart(2, '0'))).join(' ')}, ` +
        `palettes ${a.pagePalettes.map((p) => (p < 0 ? '--' : p.toString(16))).join(' ')}; ${d.cols} × ${d.rows} pages`,
    );
  }
}
