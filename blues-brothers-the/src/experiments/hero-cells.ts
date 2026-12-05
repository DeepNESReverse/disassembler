/**
 * Which byte of the hero's x/y pairs is the high one (STATUS §4: x `$03EA`/`$03EC`, y `$03F0`/`$03F2`):
 * prints them and the camera at a few play frames of each chapter.
 *   node --experimental-strip-types --no-warnings src/experiments/hero-cells.ts
 */
import { Run } from '../../libs/kit/src/run.ts';
const run = new Run();
const h = (n: number) => n.toString(16).padStart(2, '0');
for (const f of [200, 1000, 2000, 3500, 6000, 9000, 12000]) {
  run.to(f);
  const r = run.m.ram;
  console.log(f, 'ch', r[0x37], 'play', r[0x1a], 'x', h(r[0x3ea]), h(r[0x3ec]), 'y', h(r[0x3f0]), h(r[0x3f2]), 'cam', r[7] | (r[8] << 8), r[9] | (r[10] << 8));
}
