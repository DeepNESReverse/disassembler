/**
 * The rooms (src/compose.ts) against the run: every pair of cells the camera scrolls between in the
 * FCEUX capture (`$22` and `$22 + 1` with `$FC` ≠ 0, `$22` and `$22 + cols` with `$FA` ≠ 0) must be
 * one room, and every change of `$22` that is no scroll (a door) must go to another room.
 *   node --experimental-strip-types --no-warnings src/experiments/rooms-check.ts
 */
import { readCapture } from '../capture.ts';
import { inPlay, zone, ZONES, ZONE_NAMES } from '../level.ts';
import { roomsOf } from '../compose.ts';

const zones = Array.from({ length: ZONES }, (_, z) => zone(z));
const roomOf = zones.map((zn) => {
  const m = new Map<number, number>();
  roomsOf(zn).forEach((c, r) => c.forEach((i) => m.set(i, r)));
  return m;
});
let pairs = 0;
let apart = 0;
let jumps = 0;
let jumpsSame = 0;
const seen = new Set<string>();
let last = -1;
let lastZ = -1;
for (const c of readCapture()) {
  const r = c.ram;
  const z = r[0x31];
  if (z >= ZONES || !inPlay(r)) {
    last = -1;
    continue;
  }
  const zn = zones[z];
  const a = r[0x22];
  const check = (b: number) => {
    const k = `${z}:${a}:${b}`;
    if (seen.has(k)) return;
    seen.add(k);
    pairs++;
    if (roomOf[z].get(a) !== roomOf[z].get(b)) {
      apart++;
      console.log(`zone ${ZONE_NAMES[z]}: the camera scrolls ${a} ↔ ${b} (frame ${c.frame}) across rooms`);
    }
  };
  if (r[0xfc]) check(a + 1);
  if (r[0xfa]) check(a + zn.cols);
  if (last >= 0 && z === lastZ && a !== last) {
    const step = Math.abs(a - last);
    if (step !== 1 && step !== zn.cols) {
      jumps++;
      if (roomOf[z].get(a) === roomOf[z].get(last)) {
        jumpsSame++;
        console.log(`zone ${ZONE_NAMES[z]}: a jump ${last} → ${a} (frame ${c.frame}) inside one room`);
      }
    }
  }
  last = a;
  lastZ = z;
}
console.log(`${pairs} scrolled pairs, ${apart} across rooms; ${jumps} jumps of $22 (doors), ${jumpsSame} inside one room`);
