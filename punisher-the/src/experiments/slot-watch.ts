/**
 * One object slot over time: from movie frame `at` (a cached state, run.ts `at`), the slot's arrays
 * every `step` frames while the movie plays on — kind, flags, script and its position, the timer
 * `$051F`, `$0097`, `$055B`, `$05D3`, `$0399`, x and y.
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/experiments/slot-watch.ts <at> <slot> [frames 300] [step 20]
 */
import { Run } from '../run.ts';

const [at, slot, n = 300, step = 20] = process.argv.slice(2).map(Number);
const run = Run.at(at);
const h = (v: number) => v.toString(16).padStart(2, '0');
for (let f = at; f <= at + n; f += step) {
  run.to(f);
  const r = run.m.ram;
  const s = slot;
  console.log(
    `frame ${f}: kind ${h(r[0x37b + s])} flags ${h(r[0x4e3 + s])} script ${h(r[0x53d + s])}@${r[0x501 + s]} timer ${h(r[0x51f + s])} 97 ${h(r[0x97 + s])} 55b ${h(r[0x55b + s])} 5d3 ${h(r[0x5d3 + s])} 399 ${h(r[0x399 + s])} x ${(r[0x3b7 + s] | (r[0x3d5 + s] << 8)).toString(16)} y ${r[0x44d + s]}  punisher ${(r[0xc9] | (r[0xca] << 8)) + r[0x32f]}`,
  );
}
