/**
 * The script interpreter's walk over the objects: over one movie frame, every value the current
 * object `$10` takes (`LDX $10`, `$E764`) and, for each, the PCs that read zero page with X as that
 * object — which columns are the objects' own (`LDA $70,X` and the like).
 *   node --experimental-strip-types --no-warnings src/experiments/object-loop.ts <frame>
 */
import { Run } from '../run.ts';

const f = Number(process.argv[2] ?? 700);
const run = new Run();
run.to(f - 1);
const m = run.m;
const objects: number[] = [];
const columns = new Map<number, Set<number>>();
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const read = m.hooks.read;
m.hooks.read = (a, v) => {
  read?.(a, v);
  const op = m.peek(pc);
  const x = m.cpu.x;
  // zp,X (B5 LDA, 95 STA, 15/35/55/75/D5/F5 …): the column is the address minus X.
  const zpx = (op & 0x1f) === 0x15 || op === 0xb6 || op === 0x96;
  const absx = (op & 0x1f) === 0x1d || op === 0xbc;
  if (a < 0x800 && (zpx || absx) && x === m.ram[0x10]) {
    const base = zpx ? (a - x) & 0xff : a - x;
    if (!columns.has(base)) columns.set(base, new Set());
    columns.get(base)!.add(x);
  }
  if (a === 0x10 && objects[objects.length - 1] !== v) objects.push(v);
};
run.to(f);
console.log(`$10 over frame ${f}: ${objects.map((v) => v.toString(16)).join(' ')}`);
for (const [base, xs] of [...columns].sort((a, b) => a[0] - b[0])) {
  console.log(`  column $${base.toString(16).padStart(4, '0')},X  X = ${[...xs].sort((a, b) => a - b).map((v) => v.toString(16)).join(' ')}`);
}
