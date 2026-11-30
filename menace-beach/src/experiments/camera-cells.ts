/**
 * The camera in RAM: over the TAS's world 1, the cells (and pairs of cells, low + high) whose value
 * moves with the camera — the plane x of line 120 unwrapped, as walk.ts measures it — by the same
 * amount every frame (an offset allowed), with how many frames they agree.
 *   node --experimental-strip-types --no-warnings src/experiments/camera-cells.ts [from] [to]
 */
import { Run } from '../run.ts';

const [from = 200, to = 1800] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from);
let camera = 0;
let last = run.m.lineX[120];
const rows: { camera: number; ram: Uint8Array }[] = [];
while (run.frame < to) {
  run.to(run.frame + 1);
  const x = run.m.lineX[120];
  camera += ((x - last + 768) % 512) - 256;
  last = x;
  rows.push({ camera, ram: run.m.ram.slice() });
}
/** Frames where the cell moved as the camera did `lag` frames later (the RAM leads the picture). */
const score = (a: number, lag: number) => {
  let agree = 0;
  let moved = 0;
  for (let i = 1; i + lag < rows.length; i++) {
    const d = (rows[i].ram[a] - rows[i - 1].ram[a] + 256) % 256;
    const dc = (((rows[i + lag].camera - rows[i + lag - 1].camera) % 256) + 256) % 256;
    if (dc) moved++;
    if (d === dc && dc) agree++;
  }
  return moved ? agree / moved : 0;
};
const found: [string, number][] = [];
for (let a = 0; a < 0x800; a++) {
  if (a >= 0x100 && a < 0x140) continue;
  for (const lag of [0, 1, 2]) {
    const s = score(a, lag);
    if (s > 0.6) found.push([`$${a.toString(16).padStart(4, '0')} lag ${lag}`, s]);
  }
}
console.log(`${rows.length} frames, camera moved ${camera}`);
for (const [name, s] of found.sort((x, y) => y[1] - x[1])) console.log(`  ${name}: ${(100 * s).toFixed(1)}% of the camera's moves`);
