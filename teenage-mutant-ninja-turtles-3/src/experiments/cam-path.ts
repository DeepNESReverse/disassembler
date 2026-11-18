import { Run } from '../run.ts';
const [from, to, step] = process.argv.slice(2).map(Number);
const run = new Run();
const h = (v: number) => v.toString(16).padStart(2, '0');
for (let f = from; f <= to; f += step) {
  run.to(f);
  const r = run.m.ram;
  console.log(f, 'lvl', h(r[0x58]), 'cam', [0x761, 0x762, 0x763, 0x764, 0x765, 0x766].map((a) => h(r[a])).join(' '), 'line40 x', run.m.lineX[40], 'y', run.m.lineY[40], 'y200', run.m.lineY[200], 'ctrl', h(run.m.lineCtrl[40]));
}
