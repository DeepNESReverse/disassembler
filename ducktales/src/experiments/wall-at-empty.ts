/**
 * Walking toward a grid cell of `$FF` (no room) on the same room row: from a frame of the run, a pad
 * held, Scrooge's x `$0730:$0720` and the camera's `$F3:$F2` every few frames. The Amazon's room row
 * 4 has no room in column 6, between room `$12` (column 5) and room `$14` (column 7, where the run
 * climbs at frames 1 350-1 480).
 *   node --experimental-strip-types --no-warnings src/experiments/wall-at-empty.ts [frame 1400] [pad 64 = Left] [frames 120]
 */
import { runAt } from '../state-cache.ts';

const from = Number(process.argv[2] ?? 1400);
const pad = Number(process.argv[3] ?? 64);
const n = Number(process.argv[4] ?? 120);
const run = runAt(from);
for (let f = from + 1; f < run.pads.length; f++) run.pads[f] = f <= from + n ? pad : 0;
const r = run.m.ram;
for (let f = from; f <= from + n; f += 8) {
  run.to(f);
  console.log(`f${f} $F1 ${r[0xf1]} cam x ${r[0xf3] * 256 + r[0xf2]} scrooge x ${r[0x730] * 256 + r[0x720]} (on screen ${r[0x650]}) y ${r[0x640]} lives ${r[0x361]}`);
}
