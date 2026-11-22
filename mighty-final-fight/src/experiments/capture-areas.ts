/**
 * The frames the area counter `$0067`, the round `$0061` and the round's part `$0060` change on in the
 * FCEUX capture (STATUS §2), and how many frames lagged.
 *   node --experimental-strip-types --no-warnings src/experiments/capture-areas.ts
 */
import { readCapture } from '../capture.ts';

const hex = (v: number, n = 2) => v.toString(16).padStart(n, '0');
const last = new Map<number, number>();
let frames = 0;
let lagged = 0;
let offFormula = 0;
for (const c of readCapture()) {
  frames = c.frame;
  if (c.lagged) lagged++;
  if (c.ram[0x67] !== 0xff && c.ram[0x67] !== c.ram[0x61] * 3 + c.ram[0x60]) offFormula++;
  for (const a of [0x67, 0x61, 0x60]) {
    const v = c.ram[a];
    if (last.has(a) && last.get(a) !== v) console.log(`frame ${c.frame}: $${hex(a, 4)} ${hex(last.get(a)!)} -> ${hex(v)}`);
    last.set(a, v);
  }
}
console.log(`${frames} frames, ${lagged} lagged, ${offFormula} frames where $67 != $61 * 3 + $60`);
