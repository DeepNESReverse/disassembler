/**
 * Hamton's place tried (STATUS §9): from movie frame FROM in section 2 (round 1, part 1-2), Buster
 * walks to x TX (pressing right while left of it, nothing after) and stands; every 20 frames the
 * part's state `$4C`, the scene step `$06D5`, the section `$063A`, the carrots `$07E1`, the lives
 * `$07E0` and his place. CARROTS=n sets `$07E1` first.
 *   node --experimental-strip-types --no-warnings src/experiments/hamton-try.ts [from] [tx] [frames]
 */
import { runNear } from '../state-cache.ts';

const FROM = Number(process.argv[2] ?? 2600), TX = Number(process.argv[3] ?? 1640), N = Number(process.argv[4] ?? 900);
const run = runNear(FROM - 1);
run.to(FROM);
const r = run.m.ram;
if (process.env.CARROTS) r[0x7e1] = Number(process.env.CARROTS);
const out: string[] = [];
for (let i = 0; i < N; i++) {
  const x = r[0x61] | (r[0x62] << 8);
  run.pads[run.frame + 1] = x < TX - 2 ? 0x80 : x > TX + 2 ? 0x40 : 0;
  run.to(run.frame + 1);
  if (i % 20 === 0)
    out.push(`${run.frame}: $4C ${r[0x4c].toString(16)} step ${r[0x6d5].toString(16)} sec ${r[0x63a].toString(16)} carrots ${r[0x7e1]} lives ${r[0x7e0]} x ${r[0x61] | (r[0x62] << 8)} y ${r[0x69] | (r[0x6a] << 8)} b6 ${r[0x7b6]}`);
}
console.log(out.join('\n'));
