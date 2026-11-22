/**
 * The frames the cells named by the known codes as the stage (`$5F`, "Level Select") and the area
 * (`$C5`, "Level Modifier") change on in the FCEUX capture (STATUS §2), and the capture's length and
 * lag frames. `CELLS=5f,c5,…` picks other cells.
 *   node --experimental-strip-types --no-warnings src/experiments/capture-areas.ts
 */
import { readCapture } from '../capture.ts';

const cells = (process.env.CELLS ?? '5f,c5').split(',').map((h) => parseInt(h, 16));
let last = '';
let frames = 0;
let lagged = 0;
for (const c of readCapture()) {
  frames = c.frame;
  if (c.lagged) lagged++;
  const v = cells.map((a) => `$${a.toString(16)}=${c.ram[a].toString(16).padStart(2, '0')}`).join(' ');
  if (v !== last) console.log(`frame ${c.frame}: ${v}`);
  last = v;
}
console.log(`${frames} frames, ${lagged} lagged`);
