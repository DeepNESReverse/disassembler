/**
 * How the switches, traps and other unclear kinds behave in the run (STATUS §8): per slot life
 * (kind, list entry, first place), its frames and how far it moved in x and y, and its sub-types.
 *   node --experimental-strip-types --no-warnings src/experiments/kind-moves.ts
 */
import { Run } from '../run.ts';

const want = new Set([0x52, 0x72, 0x73, 0x74, 0x75, 0x7c, 0x7d, 0x7e, 0x7f, 0x80, 0x81, 0x82, 0x86, 0x89, 0x8e, 0x90, 0x91, 0x92, 0x93, 0x94, 0x96, 0x97, 0x98]);
const run = new Run();
type Life = { k: number; first: number; last: number; xmin: number; xmax: number; ymin: number; ymax: number; subs: Set<number> };
const lives = new Map<string, Life>();
for (let f = 400; f < run.pads.length; f++) {
  run.to(f);
  const m = run.m.ram;
  for (let s = 0; s < 16; s++) {
    const k = m[0x3fe + s];
    if (!want.has(k)) continue;
    const x = m[0x4be + s] * 256 + m[0x4ae + s];
    const y = m[0x4ee + s] * 256 + m[0x4de + s];
    const key = `${k}:${m[0x41e + s]}:${m[0x4fe + s]},${m[0x51e + s]}`;
    let v = lives.get(key);
    if (!v) lives.set(key, (v = { k, first: f, last: f, xmin: x, xmax: x, ymin: y, ymax: y, subs: new Set() }));
    v.last = f;
    v.xmin = Math.min(v.xmin, x);
    v.xmax = Math.max(v.xmax, x);
    v.ymin = Math.min(v.ymin, y);
    v.ymax = Math.max(v.ymax, y);
    v.subs.add(m[0x40e + s]);
  }
}
const byKind = new Map<number, Life[]>();
for (const v of lives.values()) (byKind.get(v.k) ?? byKind.set(v.k, []).get(v.k)!).push(v);
for (const [k, vs] of [...byKind].sort((a, b) => a[0] - b[0]))
  console.log(
    `$${k.toString(16)}: ${vs.length} lives; ` +
      vs.map((v) => `${v.first}-${v.last} dx ${v.xmax - v.xmin} dy ${v.ymax - v.ymin} sub ${[...v.subs].join(',')}`).join('; '),
  );
