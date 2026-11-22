/**
 * The frames the zone cell `$0031` changes on in the FCEUX capture (STATUS §2: 0-$0A the zones, $0B the map, $0C the map after zone H, $0D a zone cleared), to set beside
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
  const v = c.ram[0x31];
  if (v !== last) {
    if (last >= 0) console.log(`frame ${c.frame}: $0031 ${last.toString(16).padStart(2, '0')} -> ${v.toString(16).padStart(2, '0')}`);
    last = v;
  }
}
console.log(`${frames} frames, ${lagged} lagged`);
