/**
 * Which RAM cells change seldom in the FCEUX capture (a mission, area or lives cell is among them):
 * every cell's changes over the whole movie counted and its values listed.
 *   node --experimental-strip-types --no-warnings src/experiments/capture-rare-cells.ts [max changes, 40] [min, 3]
 */
import { readCapture } from '../capture.ts';

const max = Number(process.argv[2] ?? 40);
const min = Number(process.argv[3] ?? 3);
let prev: Uint8Array | null = null;
const changes: { f: number; v: number }[][] = Array.from({ length: 0x800 }, () => []);
let last = 0;
for (const c of readCapture()) {
  last = c.frame;
  if (prev) {
    for (let a = 0; a < 0x800; a++) {
      if (c.ram[a] !== prev[a] && changes[a].length <= max) changes[a].push({ f: c.frame, v: c.ram[a] });
    }
  }
  prev = c.ram.slice();
}
const hex = (v: number, n = 2) => v.toString(16).padStart(n, '0');
for (let a = 0; a < 0x800; a++) {
  const c = changes[a];
  if (c.length >= min && c.length <= max && !(a >= 0x100 && a < 0x200))
    console.log(`$${hex(a, 4)} ${String(c.length).padStart(2)}: ${c.map((x) => `${x.f}=${hex(x.v)}`).join(' ')}`);
}
console.log(`capture to ${last}`);
