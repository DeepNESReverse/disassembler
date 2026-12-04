/**
 * The whole movie with `k` empty frames put in at movie frame `cut` (k < 0: |k| frames taken out),
 * played by `Run`: every change of the cells `CELLS` (hex, default the lives `$00B0`), and where it ends.
 * Several cuts can be given as `cut:k,cut:k`.
 *   node --experimental-strip-types --no-warnings src/experiments/shift-play.ts <cut:k[,cut:k…]> [until]
 */
import { Run } from '../run.ts';

const cuts = (process.argv[2] ?? '')
  .split(',')
  .filter(Boolean)
  .map((s) => s.split(':').map(Number));
const until = Number(process.argv[3] ?? Infinity);
const run = new Run();
let pads = [...run.pads];
// Latest cut first, so the earlier cuts' frame numbers stay the movie's.
for (const [cut, k] of [...cuts].sort((a, b) => b[0] - a[0])) {
  pads =
    k > 0
      ? [...pads.slice(0, cut), ...new Array(k).fill(0), ...pads.slice(cut)]
      : [...pads.slice(0, cut), ...pads.slice(cut - k)];
}
(run.pads as number[]).splice(0, run.pads.length, ...pads);
const CELLS = (process.env.CELLS ?? 'b0').split(',').map((h) => parseInt(h, 16));
const hex = (n: number) => n.toString(16).padStart(2, '0');
let last = '';
while (run.frame < Math.min(pads.length, until)) {
  run.to(run.frame + 1);
  const s = CELLS.map((a) => `${a.toString(16).padStart(4, '0')}=${hex(run.m.ram[a])}`).join(' ');
  if (s !== last) console.log(`${run.frame}: ${s}`);
  last = s;
}
console.log(`end ${run.frame}: ${last}`);
