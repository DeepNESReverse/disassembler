/**
 * The music requests in an FCEUX capture: the frames the request byte `$0141` takes a new value with
 * bit 7 set (a request the driver has not taken yet), as `id` — to tell from FCEUX alone how far a
 * movie got (the bosses' $13/$14, the ending's $0B).
 *   CAPTURE=… node --experimental-strip-types --no-warnings src/experiments/capture-music.ts
 */
import { readCapture } from '../capture.ts';

let last = -1;
for (const c of readCapture()) {
  const v = c.ram[0x141];
  if (v !== last && v & 0x80 && (v & 0x7f) !== 0) console.log(`frame ${c.frame}: music $${(v & 0x7f).toString(16)}`);
  last = v;
}
