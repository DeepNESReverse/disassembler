/**
 * Cells that move with the hero: over a stretch, cells whose frame-to-frame steps are small (1-3)
 * on most frames and whose sum (screen x) plus the camera's steps track the walk.
 *   node --experimental-strip-types --no-warnings src/experiments/hero-search.ts <from> <to>
 */
import { Run } from '../../libs/kit/src/run.ts';
const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from);
const prev = run.m.ram.slice(0, 0x800);
const steps = new Int32Array(0x800), moves = new Int32Array(0x800), big = new Int32Array(0x800);
const camPrev = { v: run.m.ram[0x26] | (run.m.ram[0x27] << 8) };
let camMoves = 0;
const withCam = new Int32Array(0x800);
for (let f = from + 1; f <= to; f++) {
  run.to(f);
  const r = run.m.ram;
  const cam = r[0x26] | (r[0x27] << 8);
  const dc = cam - camPrev.v;
  camPrev.v = cam;
  if (dc) camMoves++;
  for (let a = 0x10; a < 0x800; a++) {
    if (a >= 0x100 && a < 0x200) continue;
    const d = ((r[a] - prev[a] + 384) & 255) - 128;
    if (d) moves[a]++;
    if (Math.abs(d) <= 3 && d) steps[a]++;
    if (Math.abs(d) > 8) big[a]++;
    if (dc && d === 0) withCam[a]++;
    prev[a] = r[a];
  }
}
const rows = [];
for (let a = 0; a < 0x800; a++) if (steps[a] > (to - from) * 0.3 && big[a] < 5) rows.push([a, steps[a], moves[a], big[a], withCam[a]]);
rows.sort((x, y) => y[1] - x[1]);
console.log(`camera moved on ${camMoves} of ${to - from} frames`);
for (const [a, s, mv, b, wc] of rows.slice(0, 25)) console.log(`$${a.toString(16).padStart(4, '0')} small steps ${s} moves ${mv} big ${b} still-while-camera-moves ${wc}`);
