/**
 * Which RAM cells change seldom over the whole TAS (a level, area or lives cell is among them):
 * the run played here, every cell's changes counted and its values listed.
 *   node --experimental-strip-types --no-warnings src/experiments/rare-cells.ts [max changes, 40]
 */
import { Run } from '../run.ts';

const max = Number(process.argv[2] ?? 40);
const run = new Run();
const end = run.pads.length - 1;
const prev = run.m.ram.slice();
const changes: { f: number; v: number }[][] = Array.from({ length: 0x800 }, () => []);
for (let f = run.frame + 1; f <= end; f++) {
  run.to(f);
  for (let a = 0; a < 0x800; a++) {
    if (run.m.ram[a] !== prev[a]) {
      if (changes[a].length <= max) changes[a].push({ f, v: run.m.ram[a] });
      prev[a] = run.m.ram[a];
    }
  }
}
const hex = (v: number, n = 2) => v.toString(16).padStart(n, '0');
for (let a = 0x10; a < 0x800; a++) {
  const c = changes[a];
  if (c.length >= 3 && c.length <= max && !(a >= 0x100 && a < 0x200))
    console.log(`$${hex(a, 4)} ${String(c.length).padStart(2)}: ${c.map((x) => `${x.f}=${hex(x.v)}`).join(' ')}`);
}
console.log(`played to ${end}`);
