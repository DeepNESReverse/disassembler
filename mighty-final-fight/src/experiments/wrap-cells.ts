/**
 * Which cell carries a scroll cell's high byte: on every frame the cell given wraps (falls by more than
 * 128, or climbs by more than 128), the cells that step by one the same frame, counted.
 *   node --experimental-strip-types --no-warnings src/experiments/wrap-cells.ts <hex cell> [to]
 */
import { readCapture } from '../capture.ts';

const cell = parseInt(process.argv[2], 16);
const to = Number(process.argv[3] ?? Infinity);
let prev: Uint8Array | null = null;
let wraps = 0;
const up = new Map<number, number>();
const down = new Map<number, number>();
for (const c of readCapture()) {
  if (c.frame > to) break;
  if (prev) {
    const d = c.ram[cell] - prev[cell];
    if (d < -128 || d > 128) {
      wraps++;
      const m = d < 0 ? up : down;
      for (let a = 0; a < 0x800; a++) {
        const e = (c.ram[a] - prev[a]) & 0xff;
        if (e === (d < 0 ? 1 : 0xff)) m.set(a, (m.get(a) ?? 0) + 1);
      }
    }
  }
  prev = c.ram.slice();
}
const top = (m: Map<number, number>) =>
  [...m].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([a, n]) => `$${a.toString(16).padStart(4, '0')}:${n}`).join(' ');
console.log(`${wraps} wraps; stepping up with a forward wrap: ${top(up)}`);
console.log(`stepping down with a backward wrap: ${top(down)}`);
