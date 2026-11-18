/**
 * Cells that count down over a stretch of the run: every frame's RAM compared with the frame
 * before; a cell is listed when it went down by 1 at least `MIN` times and never up.
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/experiments/counters.ts <from> <to> [MIN=5]
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const min = Number(process.env.MIN ?? 5);
const run = Run.at(from);
const downs = new Uint32Array(0x800);
const ups = new Uint32Array(0x800);
let prev = run.m.ram.slice(0, 0x800);
const first = prev.slice();
for (let f = from + 1; f <= to; f++) {
  run.to(f);
  const r = run.m.ram;
  for (let a = 0; a < 0x800; a++) {
    if (r[a] === prev[a] - 1) downs[a]++;
    else if (r[a] > prev[a]) ups[a]++;
  }
  prev = r.slice(0, 0x800);
}
for (let a = 0; a < 0x800; a++)
  if (downs[a] >= min && ups[a] === 0) console.log(`$${a.toString(16).padStart(4, '0')}: ${first[a]} → ${prev[a]}, ${downs[a]} steps down`);
