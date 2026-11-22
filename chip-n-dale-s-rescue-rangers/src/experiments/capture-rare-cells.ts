/**
 * rare-cells.ts over the FCEUX capture instead of this NES: which RAM cells change seldom in the
 * run as FCEUX played it (the level cell is among them).
 *   node --experimental-strip-types --no-warnings src/experiments/capture-rare-cells.ts [max changes, 40]
 */
import { readCapture } from '../capture.ts';

const max = Number(process.argv[2] ?? 40);
const prev = new Int16Array(0x800).fill(-1);
const changes: { f: number; v: number }[][] = Array.from({ length: 0x800 }, () => []);
let last = 0;
for (const c of readCapture()) {
  last = c.frame;
  for (let a = 0; a < 0x800; a++) {
    if (c.ram[a] !== prev[a]) {
      if (prev[a] >= 0 && changes[a].length <= max) changes[a].push({ f: c.frame, v: c.ram[a] });
      prev[a] = c.ram[a];
    }
  }
}
const h = (v: number, n = 2) => v.toString(16).padStart(n, '0');
for (let a = 0; a < 0x800; a++) {
  const ch = changes[a];
  if (ch.length && ch.length <= max) console.log(`$${h(a, 4)} ${String(ch.length).padStart(2)}: ${ch.map((c) => `${c.f}=${h(c.v)}`).join(' ')}`);
}
console.log(`${last} frames`);
