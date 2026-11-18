/**
 * Every object born in the FCEUX capture: a slot's kind `$0424,X` (slots 4-17, the loop `$F0CB`) going
 * from 0 to k, counted per scene `$0042` and kind; with the first frame each kind was seen (STATUS §8).
 *   node --experimental-strip-types --no-warnings src/experiments/kinds-born.ts
 */
import { readCapture } from '../capture.ts';

const prev = new Uint8Array(18);
const per = new Map<number, Map<number, { n: number; first: number }>>();
for (const c of readCapture()) {
  if (c.frame < 282) continue;
  for (let s = 0; s < 18; s++) {
    const k = c.ram[0x424 + s];
    if (k && k !== prev[s]) {
      const sc = c.ram[0x42];
      if (!per.has(sc)) per.set(sc, new Map());
      const e = per.get(sc)!.get(k) ?? { n: 0, first: c.frame };
      e.n++;
      per.get(sc)!.set(k, e);
    }
    prev[s] = k;
  }
}
for (const [sc, kinds] of [...per].sort((a, b) => a[0] - b[0]))
  console.log(`scene ${sc}: ${[...kinds].sort((a, b) => a[0] - b[0]).map(([k, e]) => `${k.toString(16)}×${e.n}@${e.first}`).join(' ')}`);
