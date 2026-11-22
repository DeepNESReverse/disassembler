/**
 * Which RAM cells hold the camera: over a stretch of the run, the PPU's x and y at a line (machine.ts
 * `lineX`/`lineY`) against every RAM cell's low byte; the cells that equal it on 95 % of the frames.
 *   node --experimental-strip-types --no-warnings src/experiments/camera-cells.ts <from> <to> [line]
 */
import { Run } from '../run.ts';

const from = Number(process.argv[2]);
const to = Number(process.argv[3]);
const line = Number(process.argv[4] ?? 100);
const run = new Run();
run.to(from);
const okX = new Uint32Array(0x800);
const okY = new Uint32Array(0x800);
let n = 0;
const xs = new Set<number>();
for (let f = from + 1; f <= to; f++) {
  run.to(f);
  const x = run.m.lineX[line] & 0xff;
  const y = run.m.lineY[line];
  xs.add(run.m.lineX[line]);
  n++;
  for (let a = 0; a < 0x800; a++) {
    if (run.m.ram[a] === x) okX[a]++;
    if (run.m.ram[a] === (y & 0xff)) okY[a]++;
  }
}
const best = (ok: Uint32Array) =>
  [...ok.keys()].filter((a) => ok[a] >= n * 0.95).map((a) => `$${a.toString(16).padStart(4, '0')} ${ok[a]}/${n}`);
console.log(`plane x values seen: ${xs.size}`);
console.log('x low:', best(okX).join(', '));
console.log('y low:', best(okY).slice(0, 40).join(', '));
