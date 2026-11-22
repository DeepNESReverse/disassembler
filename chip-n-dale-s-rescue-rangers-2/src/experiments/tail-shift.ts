/**
 * Where the converted BizHawk movie parts from the game: its rows from movie frame `at` on shifted
 * by k (`+k` empty frames put in at `at`, `-k` rows dropped there), and the frames the game's state
 * `$40` changes on up to frame N (5 = stage clear, 7 = GAME OVER).
 *   node --experimental-strip-types --no-warnings src/experiments/tail-shift.ts <at> <k> [N]
 */
import { Run, fm2Pads } from '../run.ts';

const [at, k, n = 46000] = process.argv.slice(2).map(Number);
const pads = fm2Pads();
// pads[i] is movie frame i + 1.
const i = at - 1;
const shifted = k >= 0 ? [...pads.slice(0, i), ...new Array(k).fill(0), ...pads.slice(i)] : [...pads.slice(0, i), ...pads.slice(i - k)];
const run = new Run();
(run as unknown as { pads: number[] }).pads = shifted;
const changed: string[] = [];
let prev = -1;
for (let f = run.frame + 1; f <= Math.min(n, shifted.length + 200); f++) {
  run.to(f);
  const s = run.m.ram[0x40];
  if (s !== prev && f > 29000) changed.push(`${f}:${s.toString(16)}`);
  prev = s;
}
console.log(`at ${at} shift ${k}: ${changed.join(' ')}`);
