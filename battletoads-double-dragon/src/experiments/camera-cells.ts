/**
 * Which RAM cells follow the field's scroll: on movie frames from..to (every `step`), the PPU's x and
 * y at line 140 (`Machine.lineX/lineY`, the 512 × 480 nametable plane) beside every zero-page and
 * `$05xx` cell; prints the cells whose low byte moves with the scroll (mod 256) on most frames.
 *   node --experimental-strip-types --no-warnings src/experiments/camera-cells.ts <from> <to> [step]
 */
import { runAt } from '../state-cache.ts';

const [from, to, step = 1] = process.argv.slice(2).map(Number);
const run = runAt(from);
const xs: number[] = [];
const ys: number[] = [];
const rams: Uint8Array[] = [];
for (let f = from + 1; f <= to; f += step) {
  run.to(f);
  xs.push(run.m.lineX[140]);
  ys.push(run.m.lineY[140]);
  rams.push(run.m.ram.slice());
}
for (const [name, plane] of [['x', xs], ['y', ys]] as const) {
  const hits: string[] = [];
  for (let a = 0; a < 0x800; a++) {
    let same = 0;
    let moved = 0;
    for (let i = 1; i < rams.length; i++) {
      const dc = (rams[i][a] - rams[i - 1][a]) & 0xff;
      const dp = (plane[i] - plane[i - 1]) & 0xff;
      if (dp) moved++;
      if (dp && dc === dp) same++;
    }
    if (moved > 3 && same >= moved * 0.8) hits.push(`$${a.toString(16)} ${same}/${moved}`);
  }
  console.log(`${name}: ${hits.join('  ')}`);
}
console.log(`scroll x ${Math.min(...xs)}-${Math.max(...xs)}, y ${Math.min(...ys)}-${Math.max(...ys)}`);
