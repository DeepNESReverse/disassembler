// §39: the T-800's frame numbers when the motorbike runs him down (STATUS §23: from 2 478 with no input he is run
// down) and when men hit him — every frame outside $001-$01B, with how long. Unskinned.
//   node --experimental-strip-types --no-warnings src/experiments/skin-runover.ts [from] [frames] [pad]
import { Run } from '../run.ts';
const [from, n, pad] = [Number(process.argv[2] ?? 2478), Number(process.argv[3] ?? 400), Number(process.argv[4] ?? 0)];
const run = new Run(); const r = run.m.ram;
run.to(from);
for (let i = from; i < from + n + 5; i++) run.pads[i] = pad;
let last = -1, start = 0; const out: string[] = [];
for (let f = from + 1; f <= from + n; f++) {
  run.to(f);
  const fr = r[0x4a7] | (r[0x4a8] << 8);
  if (fr !== last) { if (last >= 0) out.push(`${last.toString(16)}x${f - start}`); last = fr; start = f; }
}
console.log(out.join(' '));
