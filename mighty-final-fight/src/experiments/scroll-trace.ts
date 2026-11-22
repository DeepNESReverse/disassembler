/**
 * The PPU's plane x/y at a line every N frames, with the area `$F3`, the mission `$F4`, the camera x
 * `$8B:$8C` and the cells asked for — to see where an area scrolls and how.
 *   node --experimental-strip-types --no-warnings src/experiments/scroll-trace.ts <from> <to> [every 30] [line 100] [cell hex …]
 */
import { Run } from '../run.ts';

const [from, to, every = 30, line = 100] = process.argv.slice(2, 6).map(Number);
const cells = process.argv.slice(6).map((h) => parseInt(h, 16));
const run = new Run();
const h = (n: number, w = 2) => n.toString(16).padStart(w, '0');
for (let f = from; f <= to; f += every) {
  run.to(f);
  const r = run.m.ram;
  console.log(
    `${f}: area ${h(r[0xf3])} m ${r[0xf4]} cam ${h(r[0x8b] | (r[0x8c] << 8), 3)} plane ${run.m.lineX[line]},${run.m.lineY[line]} line0 ${run.m.lineX[0]},${run.m.lineY[0]} mask ${h(run.m.lineMask[line])} ${cells.map((c) => `${h(c, 3)}=${h(r[c])}`).join(' ')}`,
  );
}
