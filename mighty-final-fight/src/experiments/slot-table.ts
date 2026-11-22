/**
 * The object slots on a frame of the run, as a table: a row per field (`$0300 + $20 × k`), a column
 * per slot (0-31), hex (STATUS §6).
 *   node --experimental-strip-types --no-warnings src/experiments/slot-table.ts <frame> [slots, 16]
 */
import { Run } from '../run.ts';

const f = Number(process.argv[2]);
const n = Number(process.argv[3] ?? 16);
const run = new Run();
run.to(f);
const r = run.m.ram;
const h = (v: number) => v.toString(16).padStart(2, '0');
console.log(`frame ${f}, part ${r[0x67]}, camera ${r[0x2d] * 256 + r[0xfc]}`);
console.log('      ' + [...Array(n).keys()].map((s) => h(s)).join(' '));
for (let k = 0; k < 24; k++) {
  const base = 0x300 + 0x20 * k;
  console.log(`$${base.toString(16).padStart(4, '0')} ` + [...Array(n).keys()].map((s) => h(r[base + s])).join(' '));
}
