/** Which frames read the pad ($4016) and $37 (screen mode) over 0..N, as ranges. STATES=0. */
import { Run } from '../../libs/kit/src/run.ts';
const N = Number(process.argv[2] ?? 1800);
const run = new Run();
const m = run.m;
let reads = 0, pc = 0;
const readers = new Set<number>();
m.hooks.exec = (p) => { pc = p; };
m.hooks.read = (a) => { if (a === 0x4016) { reads++; readers.add(pc); } };
let last = '';
for (let f = 0; f <= N; f++) {
  reads = 0;
  run.to(f);
  const k = `reads=${reads > 0 ? 'y' : 'n'} $37=${m.ram[0x37].toString(16)} $750=${m.ram[0x750].toString(16)}`;
  if (k !== last) console.log(`f${f} ${k}`);
  last = k;
}
console.log('readers', [...readers].map((x) => x.toString(16)).join(' '));
