/**
 * Which kind `$0547` the T-800's shots are (STATUS §22): over the capture, each time `$ED` (shots
 * flying) goes up, the kinds that appear in a slot that frame; and, per kind, how often it appears
 * with a shot and without one.
 *   node --experimental-strip-types --no-warnings src/experiments/shot-kind.ts
 */
import { readCapture } from '../capture.ts';

let prev: Uint8Array | null = null;
const withShot = new Map<number, number>(), without = new Map<number, number>();
for (const c of readCapture()) {
  const r = c.ram;
  if (prev) {
    const shot = r[0xed] > prev[0xed];
    for (let y = 2; y < 0x20; y += 2) {
      const k = r[0x547 + y];
      if (!k || k === prev[0x547 + y]) continue;
      const t = shot ? withShot : without;
      t.set(k, (t.get(k) ?? 0) + 1);
    }
  }
  prev = r.slice();
}
for (const k of [...new Set([...withShot.keys(), ...without.keys()])].sort((a, b) => a - b)) {
  console.log(`$${k.toString(16).padStart(2, '0')}: new in a slot ${withShot.get(k) ?? 0} times with a shot made, ${without.get(k) ?? 0} without`);
}
