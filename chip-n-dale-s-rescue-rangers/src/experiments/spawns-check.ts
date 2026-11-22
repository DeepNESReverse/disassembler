/**
 * The zones' lists (src/objects.ts) against the run: every time a slot 6-15 takes an entry (its
 * `$0590,X` turns to entry e) in the FCEUX capture, the slot's x, y and handler on that frame are
 * set beside entry e's place and its kind's record.
 *   node --experimental-strip-types --no-warnings src/experiments/spawns-check.ts
 */
import { readCapture } from '../capture.ts';
import { spawns } from '../objects.ts';
import { ZONES, ZONE_NAMES } from '../level.ts';

const lists = Array.from({ length: ZONES }, (_, z) => spawns(z));
const prev = new Uint8Array(16).fill(0xff);
const stat = new Map<string, { n: number; place: number; handler: number }>();
let shown = 0;
for (const c of readCapture()) {
  const r = c.ram;
  const z = r[0x31];
  for (let s = 6; s < 16; s++) {
    const e = r[0x590 + s];
    if (z < ZONES && e !== 0xff && e !== prev[s]) {
      const want = lists[z].find((x) => x.i === e);
      const k = ZONE_NAMES[z];
      const v = stat.get(k) ?? { n: 0, place: 0, handler: 0 };
      v.n++;
      const x = (r[0x500 + s] << 8) | r[0x4f0 + s];
      const y = r[0x520 + s] * 240 + r[0x510 + s];
      if (want && want.x === x && want.y === y) v.place++;
      else if (shown++ < 8) console.log(`frame ${c.frame} zone ${k} slot ${s} entry ${e}: ${x},${y} list ${want?.x},${want?.y}`);
      if (want && want.handler === r[0x4e0 + s]) v.handler++;
      stat.set(k, v);
    }
    prev[s] = e;
  }
}
for (const [k, v] of stat) console.log(`zone ${k}: ${v.n} entries taken into slots, ${v.place} at the list's place, ${v.handler} with its kind's handler`);
