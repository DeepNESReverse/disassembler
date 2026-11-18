/**
 * The frames the level cell `$0058` changes on in the FCEUX capture (STATUS §2: 0-$0E), to set beside
 * `src/replay.ts`'s on this NES.
 *   node --experimental-strip-types --no-warnings src/experiments/capture-areas.ts
 */
import { readCapture } from '../capture.ts';

let last = -1;
let frames = 0;
let lagged = 0;
for (const c of readCapture()) {
  frames = c.frame;
  if (c.lagged) lagged++;
  const v = c.ram[0x58];
  if (v !== last) {
    if (last >= 0) console.log(`frame ${c.frame}: $0058 ${last.toString(16).padStart(2, '0')} -> ${v.toString(16).padStart(2, '0')}`);
    last = v;
  }
}
console.log(`${frames} frames, ${lagged} lagged`);
