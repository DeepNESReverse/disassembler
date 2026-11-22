/**
 * Which RAM cells hold the camera: over frames `from`-`to`, the cells whose value is the picture's
 * scroll (the nametable-plane x of line 100: its low byte, or that plus one, the next frame's) on
 * every frame, and the cells that step by one exactly when that low byte wraps (the page).
 *   node --experimental-strip-types --no-warnings src/experiments/camera-cells.ts <from> <to>
 */
import { runNear } from '../state-cache.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const run = runNear(from);
run.to(from);
const m = run.m;
const all = () => new Set(Array.from({ length: 0x800 }, (_, i) => i));
const same = all();
const page = all();
let prevX = -1;
let prev = m.ram.slice();
let wraps = 0;
for (let f = from + 1; f <= to; f++) {
  run.to(f);
  const x = m.lineX[100] & 0xff;
  for (const a of [...same]) if (m.ram[a] !== x) same.delete(a);
  if (prevX >= 0) {
    const wrapped = x < prevX - 128 ? 1 : x > prevX + 128 ? -1 : 0;
    if (wrapped) wraps++;
    for (const a of [...page]) if (((m.ram[a] - prev[a]) << 24 >> 24) !== wrapped) page.delete(a);
  }
  prevX = x;
  prev = m.ram.slice();
}
console.log(`scroll-x cells: ${[...same].map((a) => a.toString(16)).join(' ')}`);
console.log(`page cells (${wraps} wraps): ${[...page].map((a) => a.toString(16)).join(' ')}`);
