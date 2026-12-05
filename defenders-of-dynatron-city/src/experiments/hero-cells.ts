/**
 * The hero's cells beside his sprite: the object table rows `$0600+$20k` (slot 0) and the camera
 * `$14:$13`, with the lowest sprite's y in OAM — which row is his y on the field?
 *   node --experimental-strip-types --no-warnings src/experiments/hero-cells.ts 1500 17000 29000
 */
import { Run } from '../../libs/kit/src/run.ts';
const run = new Run();
const h = (n: number) => n.toString(16).padStart(2, '0');
for (const f of process.argv.slice(2).map(Number)) {
  run.to(f);
  const r = run.m.ram;
  const rows = Array.from({ length: 8 }, (_, k) => `$06${h(k * 0x20)}=${h(r[0x600 + k * 0x20])}`).join(' ');
  const cam = r[0x13] | (r[0x14] << 8);
  const hx = r[0x620] | (r[0x640] << 8);
  console.log(`f ${f} cam ${cam} hero x ${hx} (screen ${hx - cam}) ${rows}`);
}
