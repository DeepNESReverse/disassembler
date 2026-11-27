// What of the shared bonus-room area `$42` the game builds while the run is in a room (STATUS §10):
// the parser's column (`$0725` page, `$0726` column) at its furthest, the camera, and the cells
// that could hold the camera still, frame by frame over a stay.
//   node --experimental-strip-types --no-warnings src/experiments/room-reach.ts 614 942
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
let maxCol = -1;
const seen = new Map<string, number>();
for (let f = from; f <= to; f++) {
  run.to(f);
  const col = m.ram[0x725] * 16 + m.ram[0x726];
  maxCol = Math.max(maxCol, col);
  const key = `parser col ${col} camera ${m.ram[0x71a] * 256 + m.ram[0x71c]} $0723 ${m.ram[0x723]} $0750 ${m.ram[0x750].toString(16)} $0751 ${m.ram[0x751]}`;
  if (!seen.has(key)) {
    seen.set(key, f);
    console.log(`frame ${f}: ${key}`);
  }
}
console.log(`the parser's furthest column: ${maxCol} (x ${maxCol * 16})`);
