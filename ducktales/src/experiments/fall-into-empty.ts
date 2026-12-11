/**
 * What the game does with a grid cell of `$FF` (no room) below Scrooge: from a frame of the run in the
 * Amazon's room row 3, Scrooge put over a column whose cell in row 4 is `$FF` (column 6) or a room
 * (column 7, room `$14`), and left to fall with no pad. Prints the camera's row `$F1`, x `$F3:$F2`,
 * Scrooge's x `$0730:$0720` and screen y `$0640`, the lives `$0361` and the move counter `$30`.
 *   node --experimental-strip-types --no-warnings src/experiments/fall-into-empty.ts [frame 1650] [x …]
 */
import { runAt } from '../state-cache.ts';

const from = Number(process.argv[2] ?? 1650);
const xs = process.argv.slice(3).map(Number);
for (const x of xs.length ? xs : [6 * 256 + 128, 7 * 256 + 64]) {
  const run = runAt(from);
  for (let f = from + 1; f < run.pads.length; f++) run.pads[f] = 0;
  const r = run.m.ram;
  r[0x730] = x >> 8;
  r[0x720] = x & 255;
  r[0x640] = 120;
  console.log(`== x ${x} (column ${x >> 8}), row 4 there: ${[0xff, 0x12, 0xff, 0x14][(x >> 8) - 4] === 0xff ? 'no room ($FF)' : 'a room'}`);
  for (let f = from + 1; f <= from + 240; f++) {
    run.to(f);
    if ((f - from) % 15 === 0) console.log(`f${f} $F1 ${r[0xf1]} cam x ${r[0xf3] * 256 + r[0xf2]} $30 ${r[0x30]} scrooge x ${r[0x730] * 256 + r[0x720]} y ${r[0x640]} lives ${r[0x361]} $EA ${r[0xea].toString(16)}`);
  }
}
