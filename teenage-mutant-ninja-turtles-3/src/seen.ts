/**
 * What of each area the run shows: from the packed run (out/levels/take.bin.gz, take-pack.ts), the
 * 8 × 8 tiles of the area that lie inside the field (256 × 192, above the status bar) on some
 * frame shown on the map -> out/levels/seen.json: per area, the box of them (x, y, w, h in px, on
 * 8 px) and the tiles as rows of '#' and '.'. render.ts draws only these and crops the map to the
 * box; the page's places (maps.json `ox`, `oy`) are moved by it, and the turtles' paths
 * (tas.json, on the area) are written moved -> out/levels/route.json.
 *   node --experimental-strip-types --no-warnings src/seen.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { area } from './level.ts';
import { LEVELS } from './maps.ts';
import { FIELD, MAP, SIZE } from './take-pack-layout.ts';

export interface Seen {
  x: number;
  y: number;
  w: number;
  h: number;
  rows: string[];
}

const FILE = new URL('../out/levels/seen.json', import.meta.url).pathname;
export const seen = (): Record<number, Seen> => JSON.parse(readFileSync(FILE, 'utf8'));

if (import.meta.url === `file://${process.argv[1]}`) {
  const data = gunzipSync(readFileSync('out/levels/take.bin.gz'));
  const frames = (data[4] | (data[5] << 8) | (data[6] << 16)) + 1;
  if ((data[8] | (data[9] << 8)) !== SIZE) throw new Error('the take is of another layout');
  const s = new Uint8Array(SIZE);
  const masks = new Map<number, Uint8Array>();
  const i16 = (lo: number, hi: number) => (((hi << 8) | lo) << 16) >> 16;
  let o = 10;
  for (let f = 0; f < frames; f++) {
    const count = data[o] | (data[o + 1] << 8);
    o += 2;
    for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
    o += 2 + 2 * (data[o] | (data[o + 1] << 8));
    if (!s[0] || !s[1]) continue;
    const n = LEVELS[s[0] - 1].area;
    const a = area(n);
    const cols = a.columns * 32;
    const rows = a.rows * 30;
    if (!masks.has(n)) masks.set(n, new Uint8Array(cols * rows));
    const mask = masks.get(n)!;
    const x = i16(s[MAP], s[MAP + 1]);
    const y = i16(s[MAP + 2], s[MAP + 3]);
    // Every tile any of whose pixels is in the field.
    for (let ty = Math.max(0, Math.floor(y / 8)); ty < rows && ty * 8 < y + FIELD; ty++)
      for (let tx = Math.max(0, Math.floor(x / 8)); tx < cols && tx * 8 < x + 256; tx++) mask[ty * cols + tx] = 1;
  }
  const out: Record<number, Seen> = {};
  for (const [n, mask] of masks) {
    const a = area(n);
    const cols = a.columns * 32;
    const rows = a.rows * 30;
    let x0 = cols, y0 = rows, x1 = -1, y1 = -1;
    for (let ty = 0; ty < rows; ty++)
      for (let tx = 0; tx < cols; tx++)
        if (mask[ty * cols + tx]) (x0 = Math.min(x0, tx)), (y0 = Math.min(y0, ty)), (x1 = Math.max(x1, tx)), (y1 = Math.max(y1, ty));
    const lines: string[] = [];
    for (let ty = y0; ty <= y1; ty++) {
      let l = '';
      for (let tx = x0; tx <= x1; tx++) l += mask[ty * cols + tx] ? '#' : '.';
      lines.push(l);
    }
    out[n] = { x: x0 * 8, y: y0 * 8, w: (x1 - x0 + 1) * 8, h: (y1 - y0 + 1) * 8, rows: lines };
    const all = mask.reduce((p, v) => p + v, 0);
    console.log(`area ${n}: seen ${all} of ${cols * rows} tiles, box ${x0 * 8},${y0 * 8} ${out[n].w} × ${out[n].h}`);
  }
  writeFileSync(FILE, JSON.stringify(out));
  const tas = JSON.parse(readFileSync('out/levels/tas.json', 'utf8'));
  for (const k in tas.levels) {
    const b = out[LEVELS[Number(k) - 1].area];
    tas.levels[k].segments = tas.levels[k].segments.map((g: number[][]) => g.map(([x, y, f]) => [x - b.x, y - b.y, f]));
  }
  writeFileSync('out/levels/route.json', JSON.stringify(tas) + '\n');
}
