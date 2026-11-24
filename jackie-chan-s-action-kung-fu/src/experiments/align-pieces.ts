/**
 * Where map b lies on map a by their tiles: per offset, how many of the tiles they share (both
 * blank left out) are the same; the best eight. Stage 4: 1f-2 on 1f-1 at (-32, 240), 298 of 395.
 *
 *   node --experimental-strip-types src/experiments/align-pieces.ts 1f-1 1f-2
 */
import { decodeMap, pieces } from '../level.ts';
const all = pieces();
const get = (id: string) => { const p = all.find((q) => q.id === id)!; return decodeMap(p.h, p.h.lastPage + 1, p.h.vertical); };
const a = get(process.argv[2]), b = get(process.argv[3]);
// the most common tile of each (blank)
const common = (z: any) => { const c = new Map(); for (const t of z.tiles) c.set(t, (c.get(t) ?? 0) + 1); return [...c].sort((p, q) => q[1] - p[1])[0][0]; };
const ba = common(a), bb = common(b);
const res: [number, number, number, number][] = [];
for (let dy = -a.h; dy <= a.h; dy++) for (let dx = -b.w; dx <= a.w; dx++) {
  // b's tile (x,y) over a's tile (x+dx, y+dy)
  let same = 0, n = 0;
  for (let y = 0; y < b.h; y++) { const ay = y + dy; if (ay < 0 || ay >= a.h) continue;
    for (let x = 0; x < b.w; x++) { const ax = x + dx; if (ax < 0 || ax >= a.w) continue;
      const tb = b.tiles[y * b.w + x], ta = a.tiles[ay * a.w + ax];
      if (tb === bb && ta === ba) continue; n++; if (ta === tb) same++; } }
  if (n > 60) res.push([same, n, dx * 8, dy * 8]);
}
res.sort((p, q) => q[0] - p[0]);
console.log(`a ${a.w * 8}x${a.h * 8} b ${b.w * 8}x${b.h * 8}`);
for (const r of res.slice(0, 8)) console.log(`b at a+(${r[2]},${r[3]}): ${r[0]} of ${r[1]} tiles same`);
