/**
 * What the run shows of each area (STATUS §4): on every frame in play (the status bar split there,
 * the field's last line between 150 and 200 (193 in play), more than half of the field's tiles the map's there), every map tile under the field's lines is marked seen.
 * → out/levels/seen.json: per area the map's size in tiles, the bounding box of the seen tiles, and
 * the mask (a string of 0/1 a tile row).
 *   node --experimental-strip-types --no-warnings src/seen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from './run.ts';
import { areaMap, areaTile, type AreaMap } from './level.ts';
import type { Machine } from './machine.ts';
import type { Camera } from './camera.ts';
import { cameraOf, mapY } from './camera.ts';

/** How many of the field's tiles (every other one) are the map's under the camera: below one half the
 *  frame is not the map (the camera's first frames in an area stand at 0,0 before it is placed). */
export function matching(m: Machine, a: AreaMap, c: Camera): number {
  const nt = (m.ppu as unknown as { snapshot(): { nametables: Uint8Array } }).snapshot().nametables;
  let ok = 0;
  let all = 0;
  for (let l = c.top + 4; l < c.bottom; l += 16) {
    for (let x = 4; x < 252; x += 16) {
      const t = areaTile(a, (c.x + x) >> 3, mapY(c, a.rows, l) >> 3);
      if (t < 0) continue;
      const px = (m.lineX[l] + x) & 255;
      const py = m.lineY[l] % 480;
      all++;
      if (nt[(py >= 240 ? 0x800 : 0) + ((py % 240) >> 3) * 32 + (px >> 3)] === t) ok++;
    }
  }
  return all ? ok / all : 0;
}

export interface Seen {
  area: number;
  cols: number;
  rows: number;
  /** In map tiles: x0, y0 inclusive, x1, y1 exclusive. */
  box: [number, number, number, number];
  mask: string[];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const run = new Run();
  const end = run.pads.length - 1;
  const masks = new Map<number, Uint8Array>();
  for (let f = 700; f <= end; f++) {
    run.to(f);
    const m = run.m;
    if (!(m.lineMask[100] & 0x08)) continue;
    const c = cameraOf(m);
    if (c.bottom < 150 || c.bottom > 200) continue;
    const area = m.ram[0xf3];
    const a = areaMap(area, m.ram[0x35]);
    const w = a.cols * 32;
    const h = a.rows * 30;
    if (!masks.has(area)) masks.set(area, new Uint8Array(w * h));
    const mask = masks.get(area)!;
    if (matching(m, a, c) < 0.5) continue;
    for (let l = c.top; l < c.bottom; l += 4) {
      const ty = mapY(c, a.rows, l) >> 3;
      if (ty < 0 || ty >= h) continue;
      for (let x = 0; x < 256; x += 4) {
        const tx = (c.x + x) >> 3;
        if (tx >= 0 && tx < w) mask[ty * w + tx] = 1;
      }
    }
  }
  const out: Seen[] = [];
  for (const [area, mask] of [...masks].sort((p, q) => p[0] - q[0])) {
    const a = areaMap(area);
    const w = a.cols * 32;
    const h = a.rows * 30;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (mask[y * w + x]) {
          x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1);
        }
    const rows = [...Array(h)].map((_, y) => [...mask.subarray(y * w, y * w + w)].join(''));
    out.push({ area, cols: w, rows: h, box: [x0, y0, x1, y1], mask: rows });
    console.log(`area ${area}: ${w} × ${h} tiles, seen box x ${x0}-${x1} y ${y0}-${y1}, ${mask.reduce((s, v) => s + v, 0)} tiles seen`);
  }
  mkdirSync('out/levels', { recursive: true });
  writeFileSync('out/levels/seen.json', JSON.stringify(out));
}
