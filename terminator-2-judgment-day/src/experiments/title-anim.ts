// Terminator 2's title left alone (no pads from `from`): how long it stays, and its sprites over time — each
// distinct (x, y, tile, attribute) seen, and on which frames — to know which are a still picture and which move.
//   node --experimental-strip-types --no-warnings src/experiments/title-anim.ts [from] [frames]
import { Run } from '../run.ts';
const from = Number(process.argv[2] ?? 1012), n = Number(process.argv[3] ?? 600);
const run = new Run();
for (let f = from; f < from + n + 2; f++) run.pads[f] = 0;
run.to(from);
const seen = new Map<string, [number, number, number]>(); let banksChange = '';
for (let f = from + 1; f <= from + n; f++) {
  run.to(f);
  const o = run.m.ram.subarray(0x200, 0x300);
  for (let i = 0; i < 64; i++) {
    if (o[i * 4] >= 0xef) continue;
    const k = `${o[i * 4 + 3]},${o[i * 4] + 1} t${o[i * 4 + 1].toString(16)} a${o[i * 4 + 2].toString(16)}`;
    const e = seen.get(k); if (!e) seen.set(k, [f, f, 1]); else { e[1] = f; e[2]++; }
  }
  const b = Array.from(run.m.ram.subarray(0xb1, 0xb7), (v) => v.toString(16)).join(' ');
  if (b !== banksChange) { console.log(`${f}: banks ${b}, D1 ${run.m.ram[0xd1]}`); banksChange = b; }
}
const still = [...seen].filter(([, [, , c]]) => c > n * 0.9).length;
console.log(`${seen.size} distinct sprites seen; ${still} there nearly always`);
for (const [k, [a, b, c]] of [...seen].filter(([, [, , c]]) => c <= n * 0.9).slice(0, 40)) console.log(k, `${a}-${b} x${c}`);
