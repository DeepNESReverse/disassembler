// The background palette and PPUCTRL over the run, each time either changes:
//   node --experimental-strip-types --no-warnings src/experiments/palettes.ts [to]
import { Run } from '../run.ts';
const to = Number(process.argv[2] ?? 9554);
const run = new Run();
let last = '';
while (run.frame < to) {
  run.to(run.frame + 1);
  const s = run.m.ppu.snapshot();
  const key = [...s.palette.subarray(0, 16)].map((v) => v.toString(16).padStart(2, '0')).join(' ') + `  ctrl ${s.ctrl.toString(16)}`;
  if (key !== last) console.log(`frame ${run.frame}: ${key}`), (last = key);
}
