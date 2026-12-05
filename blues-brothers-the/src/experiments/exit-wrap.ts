/**
 * The hero just before each chapter's exit test passes (exit-check.ts): his x `$03EA:$03EC`,
 * y `$03F0:$03F2`, the cells the test reads (`$03E6`, `$03E8`), his state `$45` and the camera.
 *   node --experimental-strip-types --no-warnings src/experiments/exit-wrap.ts
 */
import { Run } from '../../libs/kit/src/run.ts';
const run = new Run();
const r = run.m.ram;
for (const end of [1602, 2975, 5324, 8380, 13083]) {
  for (const f of [end - 40, end - 20, end - 8, end - 4, end - 2, end - 1]) {
    run.to(f);
    const x = r[0x3ea] | (r[0x3ec] << 8), y = r[0x3f0] | (r[0x3f2] << 8);
    console.log(`${f}: ch ${r[0x37]} hero x ${x} (${(x << 16) >> 16}) y ${y} E6 ${r[0x3e6]} E8 ${r[0x3e8]} 45 ${r[0x45].toString(16)} cam ${r[7] | (r[8] << 8)},${r[9] | (r[10] << 8)}`);
  }
}
