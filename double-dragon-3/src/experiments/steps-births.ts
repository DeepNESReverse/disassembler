/**
 * The areas' scripts as the run steps through them (`$0423` the step, `$0424` its command, the record
 * from `$992D[area]` in PRG bank 12) and the slots born while each step is on: slot, kind (`$BF+slot`),
 * the slot's flags (`$3C+slot`).
 *   node --experimental-strip-types --no-warnings src/experiments/steps-births.ts [to frame]
 */
import { Run } from '../run.ts';

const run = new Run();
const end = Number(process.argv[2] ?? run.pads.length - 1);
const h = (v: number) => v.toString(16).padStart(2, '0');
let step = -1;
let area = -1;
let line = '';
const alive = new Array(9).fill(false);
for (let f = 309; f <= end; f++) {
  run.to(f);
  const r = run.m.ram;
  if (r[0x423] !== step || r[0x422] !== area) {
    if (line) console.log(line);
    step = r[0x423];
    area = r[0x422];
    line = `frame ${f} area ${area} step ${step} command ${h(r[0x424])}:`;
  }
  for (let s = 2; s < 9; s++) {
    const now = (r[0x3c + s] & 0x80) !== 0;
    if (now && !alive[s]) line += ` ${s}=${h(r[0xbf + s])}/${h(r[0x3c + s])}`;
    alive[s] = now;
  }
}
console.log(line);
