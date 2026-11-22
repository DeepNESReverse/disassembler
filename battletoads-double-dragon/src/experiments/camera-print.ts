/**
 * The camera cells beside the PPU's scroll on some movie frames: `$8E:$8D` (x), `$90:$8F` (y), the
 * area `$15`, the map `$10`, and the nametable x/y at lines 40, 140 and 200.
 *   node --experimental-strip-types --no-warnings src/experiments/camera-print.ts <frame> …
 */
import { runAt } from '../state-cache.ts';

for (const f of process.argv.slice(2).map(Number)) {
  const run = runAt(f);
  const r = run.m.ram;
  const h = (v: number) => v.toString(16).padStart(2, '0');
  const at = (l: number) => `${run.m.lineX[l]},${run.m.lineY[l]}`;
  console.log(`${f}: area ${r[0x15]} map ${r[0x10]} x ${h(r[0x8e])}${h(r[0x8d])} y ${h(r[0x90])}${h(r[0x8f])}  scroll@40 ${at(40)} @140 ${at(140)} @200 ${at(200)}  $89 ${h(r[0x89])}`);
}
