/**
 * The frames the round cell `$31` and the stage-part cell `$53` change on in the FCEUX capture
 * (STATUS §2), and the capture's length and lag frames.
 *   node --experimental-strip-types --no-warnings src/experiments/capture-areas.ts
 */
import { readCapture } from '../capture.ts';

let last = '';
let frames = 0;
let lagged = 0;
for (const c of readCapture()) {
  frames = c.frame;
  if (c.lagged) lagged++;
  const v = `$31=${c.ram[0x31]} $53=${c.ram[0x53].toString(16).padStart(2, '0')}`;
  if (v !== last) console.log(`frame ${c.frame}: ${v}`);
  last = v;
}
console.log(`${frames} frames, ${lagged} lagged`);
