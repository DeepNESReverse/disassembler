/**
 * Which area header owns each cell of a stage's grid (STATUS §5) -> out/levels/looks.json: the cell is
 * drawn with that area's block set, background CHR and palette.
 *
 * - Played areas: the cells the run's camera shows while the area plays (`$40` = 4, the area the last
 *   `$D903` header; at least 64 × 64 px of the cell in view), kept only where they join the area's
 *   start cell (the boss fights `$BB5E` and `$BCEE` draw the boss in the background, and their
 *   scroll then is not the camera: cells 0,0 … 1,1 are not theirs).
 * - Areas the run never plays (`$BA96`, `$BB2C`, `$BB45`, `$BD20`, `$BD39`, `$BD52`): their start
 *   cell, if nobody owns it.
 * - The rest of a grid's screens: from the neighbours, rows first, then columns — only from areas
 *   with the grid's first area's block set (a boss room's look, block set `$9980` or another, is not
 *   spread: the crane's room `$BC58` would paint screen 0 of grid `$9E6A` with its blocks); what is
 *   left takes the first area's look.
 *   node --experimental-strip-types --no-warnings src/looks.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readCapture } from './capture.ts';
import { AREA_HEADERS, area } from './level.ts';

export type Owners = Record<string, Record<number, number>>;
export const readOwners = (): Owners => JSON.parse(readFileSync(new URL('../out/levels/looks.json', import.meta.url), 'utf8'));

/** The run's area loads (src/experiments/header-loads.ts → runs/header-loads.txt). */
export function headerLoads(): { frame: number; header: number }[] {
  return readFileSync(new URL('../runs/header-loads.txt', import.meta.url), 'utf8')
    .trim()
    .split('\n')
    .map((l) => {
      const m = /frame (\d+): header \$([0-9a-f]+)/.exec(l)!;
      return { frame: Number(m[1]), header: parseInt(m[2], 16) };
    });
}

/** A play area (not a story scene `$BD6B+` nor the bonus game `$BD07`). */
export const isPlayArea = (h: number) => AREA_HEADERS.includes(h);

if (import.meta.url === `file://${process.argv[1]}`) {
  const loads = headerLoads();
  const seen = new Map<number, Map<number, number>>();
  let li = -1;
  for (const c of readCapture()) {
    while (li + 1 < loads.length && loads[li + 1].frame <= c.frame) li++;
    if (li < 0 || c.ram[0x40] !== 4 || !isPlayArea(loads[li].header)) continue;
    const h = loads[li].header;
    if (!seen.has(h)) seen.set(h, new Map());
    const cells = seen.get(h)!;
    const x = c.ram[0x13] * 256 + c.ram[0x10];
    const y = c.ram[0x19] * 240 + c.ram[0x16];
    for (let cy = Math.floor(y / 240); cy * 240 < y + 240 && cy < 8; cy++)
      for (let cx = Math.floor(x / 256); cx * 256 < x + 256 && cx < 8; cx++) {
        const w = Math.min(x + 256, cx * 256 + 256) - Math.max(x, cx * 256);
        const hh = Math.min(y + 240, cy * 240 + 240) - Math.max(y, cy * 240);
        if (w >= 64 && hh >= 64) cells.set(cy * 8 + cx, (cells.get(cy * 8 + cx) ?? 0) + 1);
      }
  }
  const owners: Owners = {};
  const count: Record<string, Record<number, number>> = {};
  for (const h of AREA_HEADERS) {
    const a = area(h);
    const g = a.grid.toString(16);
    owners[g] ??= {};
    count[g] ??= {};
    const start = a.startRow * 8 + a.startCol;
    const mine = seen.get(h);
    if (!mine) continue;
    // Only the cells joined to the start through cells this area showed.
    const keep = new Set<number>([start]);
    const todo = [start];
    while (todo.length) {
      const c = todo.pop()!;
      for (const n of [c - 1, c + 1, c - 8, c + 8]) {
        if (n < 0 || n >= 64 || (Math.abs(n - c) === 1 && n >> 3 !== c >> 3)) continue;
        if (keep.has(n) || !mine.has(n) || a.cells[n] < 0) continue;
        keep.add(n);
        todo.push(n);
      }
    }
    for (const c of keep) {
      if (a.cells[c] < 0) continue;
      const k = mine.get(c) ?? 0;
      if ((count[g][c] ?? -1) < k) {
        owners[g][c] = h;
        count[g][c] = k;
      }
    }
  }
  for (const h of AREA_HEADERS) {
    if (seen.has(h)) continue;
    const a = area(h);
    const g = a.grid.toString(16);
    const start = a.startRow * 8 + a.startCol;
    if (owners[g][start] === undefined && a.cells[start] >= 0) owners[g][start] = h;
  }
  // The rest from the neighbours: rows first, then columns, until nothing changes.
  for (const h of AREA_HEADERS) {
    const a = area(h);
    const o = owners[a.grid.toString(16)];
    const first = AREA_HEADERS.find((k) => area(k).grid === a.grid)!;
    const set = area(first).set;
    for (let changed = true; changed; ) {
      changed = false;
      for (const d of [1, -1, 8, -8])
        for (let c = 0; c < 64; c++) {
          if (a.cells[c] < 0 || o[c] !== undefined) continue;
          const n = c - d;
          if (n < 0 || n >= 64 || (Math.abs(d) === 1 && n >> 3 !== c >> 3) || o[n] === undefined) continue;
          if (area(o[n]).set !== set) continue;
          o[c] = o[n];
          changed = true;
        }
    }
    for (let c = 0; c < 64; c++) if (a.cells[c] >= 0 && o[c] === undefined) o[c] = first;
  }
  mkdirSync('out/levels', { recursive: true });
  writeFileSync('out/levels/looks.json', JSON.stringify(owners) + '\n');
  for (const [g, o] of Object.entries(owners)) {
    const by = new Map<number, number[]>();
    for (const [c, h] of Object.entries(o)) by.set(h, [...(by.get(h) ?? []), Number(c)]);
    console.log(`grid $${g}: ${[...by].map(([h, cs]) => `$${h.toString(16)} ${cs.map((c) => `${c & 7},${c >> 3}`).join(' ')}`).join(' | ')}`);
  }
}
