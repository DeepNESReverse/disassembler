/** Frames 0..N of the TAS: where the CPU is, $37 (screen mode), pad reads. STATES=0 recommended. */
import { Run } from '../../libs/kit/src/run.ts';
const N = Number(process.argv[2] ?? 130);
const run = new Run();
const m = run.m;
let pc = 0, padReads = 0;
const pcs = new Map<number, number>();
m.hooks.exec = (p) => { pc = p; pcs.set(p & 0xfff0, (pcs.get(p & 0xfff0) ?? 0) + 1); };
m.hooks.read = (a) => { if (a === 0x4016) padReads++; };
for (let f = 0; f <= N; f++) {
  pcs.clear(); padReads = 0;
  run.to(f);
  const top = [...pcs].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k.toString(16)}:${n}`).join(' ');
  console.log(`f${f} pad=${run.pads[f]?.toString(16)} $37=${m.ram[0x37].toString(16)} reads4016=${padReads} pc=${pc.toString(16)} hot ${top}`);
}
