/**
 * Every change of the screen list's start `$86:$87` in the FCEUX capture, with the area: where the
 * game moves its rows of screens (STATUS §4).
 *   node --experimental-strip-types --no-warnings src/experiments/screen-starts.ts
 */
import { readCapture } from '../capture.ts';
import { area } from '../level.ts';

let last = -1;
for (const c of readCapture()) {
  const v = c.ram[0x86] | (c.ram[0x87] << 8);
  if (v !== last) {
    const n = c.ram[0x58];
    const a = n < 15 ? area(n) : null;
    const start = a ? (v - a.screens) / 2 : NaN;
    const where = a ? ` (screen ${start}: column ${start % a.columns}, row ${Math.floor(start / a.columns)})` : '';
    console.log(`frame ${c.frame}: area ${n} $86 = $${v.toString(16)}${where}`);
    last = v;
  }
}
