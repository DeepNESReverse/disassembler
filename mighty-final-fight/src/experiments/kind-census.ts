/**
 * Which slots hold which kinds over the whole run, from the FCEUX capture: per slot 1-31, every value of
 * `$0320 + slot` while `$0300 + slot` has bit 7 (alive), with the parts (`$67`) it was seen in and how
 * many times it was set (a new life: bit 7 rising, or the kind changing while alive). STATUS §6.
 *   node --experimental-strip-types --no-warnings src/experiments/kind-census.ts
 */
import { readCapture } from '../capture.ts';

const h = (v: number) => v.toString(16).padStart(2, '0');
const seen = new Map<string, { births: number; parts: Set<number>; first: number }>();
const was = new Array(32).fill(-1);
for (const c of readCapture()) {
  const r = c.ram;
  for (let s = 1; s < 32; s++) {
    const alive = r[0x300 + s] & 0x80;
    const kind = alive ? r[0x320 + s] : -1;
    if (kind >= 0) {
      const k = `slot ${h(s)} kind ${h(kind)}`;
      if (!seen.has(k)) seen.set(k, { births: 0, parts: new Set(), first: c.frame });
      const e = seen.get(k)!;
      if (was[s] !== kind) e.births++;
      e.parts.add(r[0x67]);
    }
    was[s] = kind;
  }
}
for (const [k, e] of [...seen].sort()) console.log(`${k}: ${e.births} lives, parts ${[...e.parts].sort((a, b) => a - b).join(',')}, first frame ${e.first}`);
