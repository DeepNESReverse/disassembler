/**
 * Which RAM cells hold the camera: over movie frames <from>..<to>, the cells whose value equals the
 * low byte of the x (or y) the PPU drew line <line> with, on the most frames.
 *   node --experimental-strip-types --no-warnings src/experiments/camera-cells.ts <from> <to> [line 40]
 */
import { Run } from '../run.ts';

const [from, to, line = 40] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
const hitsX = new Uint32Array(0x800);
const hitsY = new Uint32Array(0x800);
let n = 0;
let moves = 0;
let lastX = -1;
// LAG=1: the RAM of the frame before (the camera the NMI set up for this picture).
const prev = new Uint8Array(0x800);
for (let f = from; f <= to; f++) {
  // RAM as the frame started being drawn (the end of the previous frame's NMI) is what the
  // picture of frame f shows: take it at line 0 of the frame drawn.
  run.to(f);
  const x = run.m.lineX[line] & 0xff;
  const y = run.m.lineY[line] & 0xff;
  if (x !== lastX) moves++;
  lastX = x;
  n++;
  if (process.env.LAG && f === from) {
    prev.set(run.m.ram);
    continue;
  }
  const ram = process.env.LAG ? prev : run.m.ram;
  for (let a = 0; a < 0x800; a++) {
    const v = ram[a];
    if (v === x) hitsX[a]++;
    if (v === y) hitsY[a]++;
  }
  prev.set(run.m.ram);
}
const best = (h: Uint32Array) =>
  [...h.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([a, c]) => `$${a.toString(16).padStart(4, '0')} ${((100 * c) / n).toFixed(0)}%`).join('  ');
console.log(`${n} frames, the x changed on ${moves}`);
console.log(`x: ${best(hitsX)}`);
console.log(`y: ${best(hitsY)}`);
