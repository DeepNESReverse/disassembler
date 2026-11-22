/**
 * A vertical move between room rows, frame by frame: `$F1` (the row), `$30` (the move's count) and the
 * nametable row line 47 shows (machine.ts lineY). Movie frames 10 570-10 640 go down from the
 * African Mines' row 0 to row 1: `$F1` is 1 from the move's first frame while the picture scrolls
 * 4 px a frame for 60 frames.
 *   node --experimental-strip-types --no-warnings src/experiments/vertical-move.ts [from 10568] [to 10640]
 */
import { Run } from '../run.ts';

const from = Number(process.argv[2] ?? 10568);
const to = Number(process.argv[3] ?? 10640);
const run = new Run();
for (let f = from; f <= to; f++) {
  run.to(f);
  const r = run.m.ram;
  console.log(`f${f} $F1 ${r[0xf1]} $30 ${r[0x30]} $F0 ${r[0xf0]} line 47 shows nametable y ${run.m.lineY[47]}, x ${run.m.lineX[47]}`);
}
