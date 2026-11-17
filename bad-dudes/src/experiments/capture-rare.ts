/**
 * Which RAM cells change seldom in the FCEUX capture (a level, area or lives cell is among them),
 * with the frames and values of their changes, to set beside rare-cells.ts on this NES.
 *   node --experimental-strip-types --no-warnings src/experiments/capture-rare.ts [max changes, 30]
 */
import { readCapture } from '../capture.ts';

const max = Number(process.argv[2] ?? 30);
const prev = new Uint8Array(0x800).fill(0xaa);
const changes: { f: number; v: number }[][] = Array.from({ length: 0x800 }, () => []);
let frames = 0;
let lagged = 0;
for (const c of readCapture()) {
  frames = c.frame;
  if (c.lagged) lagged++;
  for (let a = 0; a < 0x800; a++)
    if (c.ram[a] !== prev[a]) {
      if (changes[a].length <= max) changes[a].push({ f: c.frame, v: c.ram[a] });
      prev[a] = c.ram[a];
    }
}
const hex = (v: number, n = 2) => v.toString(16).padStart(n, '0');
for (let a = 0x10; a < 0x800; a++) {
  const c = changes[a];
  if (c.length >= 4 && c.length <= max && !(a >= 0x100 && a < 0x200) && c.at(-1)!.f > 5000)
    console.log(`$${hex(a, 4)} ${String(c.length).padStart(2)}: ${c.map((x) => `${x.f}=${hex(x.v)}`).join(' ')}`);
}
console.log(`${frames} frames, ${lagged} lagged`);
