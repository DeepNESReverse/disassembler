/** Probe: the field's scroll (line 100) and status bar's over the run. */
import { Run } from '../../libs/kit/src/run.ts';
const run = new Run();
const [a, b, s] = process.argv.slice(2).map(Number);
for (let f = a; f <= b; f += s) {
  run.to(f);
  const m = run.m;
  console.log(f, 'x', m.lineX[40], m.lineX[100], m.lineX[200], m.lineX[230], 'y', m.lineY[100], 'nt', m.lineNt[100].toString(16), 'ctrl', m.lineCtrl[100].toString(16));
}
