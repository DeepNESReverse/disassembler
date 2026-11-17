/**
 * The published movie with cuts (`BASE=170:1,300:6`, as insert-try.ts) on this NES, against a
 * reference capture shifted by the cuts: this NES's frame h against the reference's frame h minus
 * the frames put in before it. Prints the cells apart per frame from `from` to `to`, to tell whether
 * the cuts put the game back on the reference's path.
 *   BASE=… node --experimental-strip-types --no-warnings src/experiments/offset-compare.ts <reference> <from> <to>
 */
import { readCapture } from '../capture.ts';
import { FM2_PUBLISHED, Run, fm2Pads } from '../run.ts';

const [ref, from = 560, to = 3000] = [process.argv[2], ...process.argv.slice(3).map(Number)] as [string, number, number];
const IGNORE = new Set(['2fd', ...(process.env.IGNORE ?? '').split(',').filter(Boolean)].map((h) => parseInt(h, 16)));
const base = (process.env.BASE ?? '').split(',').filter(Boolean).map((c) => c.split(':').map(Number));
const cutAt = (pads: number[], p: number, d: number) =>
  d >= 0 ? [...pads.slice(0, p), ...new Array(d).fill(0), ...pads.slice(p)] : [...pads.slice(0, p), ...pads.slice(p - d)];
const pads = base.reduce((ps, [p, d]) => cutAt(ps, p, d), fm2Pads(FM2_PUBLISHED));
const pads2 = base.reduce((ps, [p, d]) => cutAt(ps, p, d), fm2Pads(FM2_PUBLISHED, 2));
const offsetAt = (h: number) => base.reduce((o, [p, d]) => (h > p ? o + d : o), 0) - Number(process.env.SHIFT ?? 0);

const theirs = new Map<number, Uint8Array>();
for (const c of readCapture(ref)) {
  if (c.frame > to) break;
  if (c.frame >= from - 20) theirs.set(c.frame, c.ram.slice());
}
const run = new Run();
(run as unknown as { pads: number[] }).pads = pads;
(run as unknown as { pads2: number[] }).pads2 = pads2;
const counts = new Map<number, number>();
let bad = 0;
let shown = 0;
for (let h = from; h <= to; h++) {
  run.to(h);
  const t = theirs.get(h - offsetAt(h));
  if (!t) continue;
  const diff: string[] = [];
  for (let a = 0x10; a < 0x800; a++) {
    if ((a >= 0x100 && a < 0x200) || IGNORE.has(a)) continue;
    if (run.m.ram[a] !== t[a]) {
      diff.push(`${a.toString(16).padStart(4, '0')}:${run.m.ram[a].toString(16)}/${t[a].toString(16)}`);
      counts.set(a, (counts.get(a) ?? 0) + 1);
    }
  }
  if (diff.length) {
    bad++;
    if (shown++ < Number(process.env.MAX ?? 12)) console.log(`frame ${h} (theirs ${h - offsetAt(h)}): ${diff.length} cells  ${diff.slice(0, 12).join(' ')}`);
  }
}
console.log(`${bad} of ${to - from + 1} frames apart; cells most often apart: ${[...counts].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([a, n]) => `${a.toString(16)}×${n}`).join(' ')}`);
