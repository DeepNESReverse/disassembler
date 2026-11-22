/**
 * What the run shows of each area (STATUS §5): on every frame in play (rendering on, the area's own
 * background bank in, more than half of the field's tiles the map's there), every map tile under the
 * field's lines is marked seen.
 * → out/levels/seen.json: per area the picture's size in tiles (render.ts: every page column 0-7 and
 * row the map has), the bounding box of the seen tiles, and the mask (a string of 0/1 a tile row).
 *   node --experimental-strip-types --no-warnings src/seen.ts
 */
import { writeFileSync } from 'node:fs';
import { Run } from './run.ts';
import { area, areaOf, areaChr, worldTile, AREAS, type Area } from './level.ts';
import { special } from './special.ts';
import type { Machine } from './machine.ts';
import { cameraOf, type Camera } from './camera.ts';

const sp = special(1);

/** How many of the field's tiles (every other one) are the map's under the camera. */
export function matching(m: Machine, a: Area, c: Camera): number {
  const nt = (m.ppu as unknown as { snapshot(): { nametables: Uint8Array } }).snapshot().nametables;
  let ok = 0;
  let all = 0;
  for (let l = 4; l < c.field; l += 16) {
    for (let x = 12; x < 244; x += 16) {
      const t = worldTile(a, c.x + x, c.y + 239 - l, sp).tile;
      if (t < 0) continue;
      const px = (m.lineX[l] + x) & 255;
      const py = m.lineY[l] % 480;
      all++;
      if (nt[(py >= 240 ? 0x800 : 0) + ((py % 240) >> 3) * 32 + (px >> 3)] === t) ok++;
    }
  }
  return all ? ok / all : 0;
}

/** Is the frame in play in area k: rendering on, the area's CHR bank in, the field the map's. */
export function inPlay(m: Machine, a: Area): Camera | null {
  if (!(m.lineMask[100] & 0x08) || m.ram[0x10a] !== areaChr(a.k)) return null;
  const c = cameraOf(m);
  if (c.field < 150 || c.field > 230) return null;
  return matching(m, a, c) > 0.5 ? c : null;
}

export interface Seen {
  area: number;
  cols: number;
  rows: number;
  /** In picture tiles (top down): x0, y0 inclusive, x1, y1 exclusive. */
  box: [number, number, number, number];
  mask: string[];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const run = new Run();
  const end = run.pads.length - 1;
  const areas = AREAS.map((_, k) => area(k));
  const masks = areas.map((a) => new Uint8Array(8 * 32 * a.rows * 30));
  const frames = areas.map(() => 0);
  for (let f = 16; f <= end; f++) {
    run.to(f);
    const r = run.m.ram;
    if (r[0x3d] > 3) continue;
    const k = areaOf(r[0x3d], r[0x3e]);
    if (k < 0) continue;
    const a = areas[k];
    const c = inPlay(run.m, a);
    if (!c) continue;
    frames[k]++;
    const H = a.rows * 30;
    for (let l = 0; l < c.field; l++) {
      const wy = c.y + 239 - l;
      const ty = H - 1 - Math.floor(wy / 8);
      if (ty < 0 || ty >= H) continue;
      for (let x = 0; x < 256; x += 8) {
        const tx = (c.x + x) >> 3;
        if (tx >= 0 && tx < 256) masks[k][ty * 256 + tx] = 1;
      }
      const tx = (c.x + 255) >> 3;
      if (tx < 256) masks[k][ty * 256 + tx] = 1;
    }
  }
  const out: Seen[] = [];
  for (const a of areas) {
    const H = a.rows * 30;
    const mk = masks[a.k];
    let [x0, y0, x1, y1] = [256, H, 0, 0];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < 256; x++)
        if (mk[y * 256 + x]) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1), Math.max(y1, y + 1)];
    const mask = [...Array(H)].map((_, y) => [...mk.subarray(y * 256, y * 256 + 256)].join(''));
    out.push({ area: a.k, cols: 256, rows: H, box: [x0, y0, x1, y1], mask });
    console.log(`area ${a.k}: ${frames[a.k]} frames in play; seen box tiles x ${x0}-${x1}, y ${y0}-${y1} of ${H}`);
  }
  writeFileSync('out/levels/seen.json', JSON.stringify(out) + '\n');
}
