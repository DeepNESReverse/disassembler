/**
 * Every birth in slots 3-15 over a stretch of the FCEUX capture (bit 7 of `$0300 + slot` rising, or the
 * slot's `$0480` entry changing while alive): the frame, the slot, the list entry `$0480`, the born set
 * `$0330`, `$0580`, the energy `$0490` and x/y (STATUS §6).
 *   node --experimental-strip-types --no-warnings src/experiments/births.ts [from] [to]
 */
import { readCapture } from '../capture.ts';

const from = Number(process.argv[2] ?? 0);
const to = Number(process.argv[3] ?? Infinity);
const h = (v: number) => v.toString(16).padStart(2, '0');
let prev: Uint8Array | null = null;
let n = 0;
for (const c of readCapture()) {
  const r = c.ram;
  if (prev && c.frame >= from && c.frame <= to) {
    for (let s = 3; s < 16; s++) {
      const now = r[0x300 + s] & 0x80, was = prev[0x300 + s] & 0x80;
      if (now && (!was || r[0x480 + s] !== prev[0x480 + s])) {
        n++;
        console.log(`${c.frame} part ${r[0x67]} slot ${s}: entry ${h(r[0x480 + s])} set ${h(r[0x330 + s])} anim ${h(r[0x580 + s])} energy ${h(r[0x490 + s])} x ${r[0x360 + s] + 256 * r[0x380 + s]} y ${r[0x3c0 + s]}`);
      }
    }
  }
  prev = r.slice();
  if (c.frame > to) break;
}
console.log(`${n} births`);
