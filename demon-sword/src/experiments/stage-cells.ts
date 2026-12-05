/**
 * Which RAM cell counts the stages in the FCEUX capture: cells that stay under 12 (from
 * their first value after the title) and change 2-15 times over the run, with the frames they step.
 *   node --experimental-strip-types --no-warnings src/experiments/stage-cells.ts [--from 300]
 */
import { readCapture } from '../../libs/kit/src/capture.ts';

const from = Number(process.argv.includes('--from') ? process.argv[process.argv.indexOf('--from') + 1] : 300);
const last = new Int16Array(0x800).fill(-1);
const steps: [number, number][][] = Array.from({ length: 0x800 }, () => []);
const bad = new Uint8Array(0x800);
for (const c of readCapture()) {
  if (c.frame < from) {
    for (let a = 0; a < 0x800; a++) last[a] = c.ram[a];
    continue;
  }
  for (let a = 0; a < 0x800; a++) {
    const v = c.ram[a];
    if (v === last[a]) continue;
    if (v > 11) bad[a] = 1;
    steps[a].push([c.frame, v]);
    last[a] = v;
  }
}
for (let a = 0x10; a < 0x800; a++) {
  if (a >= 0x100 && a < 0x200) continue;
  if (bad[a] || steps[a].length < 2 || steps[a].length > 15) continue;
  console.log(`$${a.toString(16).padStart(4, '0')}`, steps[a].map(([f, v]) => `${f}:${v}`).join(' '));
}
