/**
 * The frames the game's state `$40` changes on in the FCEUX capture, with the cells around the level
 * number at that frame (`$70-$77`, `$E0-$E4`, `$0076`).
 *   node --experimental-strip-types --no-warnings src/experiments/capture-states.ts
 */
import { readCapture } from '../capture.ts';

const h = (v: number) => v.toString(16).padStart(2, '0');
let last = -1;
let lagged = 0;
let frames = 0;
for (const c of readCapture()) {
  frames = c.frame;
  if (c.lagged) lagged++;
  const v = c.ram[0x40];
  if (v !== last) {
    const r = (a: number) => h(c.ram[a]);
    console.log(
      `${String(c.frame).padStart(5)} $40=${h(v)}  $70-77 ${[0x70, 0x71, 0x72, 0x73, 0x74, 0x75, 0x76, 0x77].map(r).join(' ')}  $e0-e4 ${[0xe0, 0xe1, 0xe2, 0xe3, 0xe4].map(r).join(' ')}`,
    );
    last = v;
  }
}
console.log(`${frames} frames, ${lagged} lagged`);
