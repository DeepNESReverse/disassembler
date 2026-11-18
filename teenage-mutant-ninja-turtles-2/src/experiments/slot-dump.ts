/**
 * The object arrays at a frame of the run: RAM from `from` to `to` in rows of 18 ($12) bytes, one
 * array a row, slot 0 first (STATUS §8).
 *   node --experimental-strip-types --no-warnings src/experiments/slot-dump.ts <frame> [from hex 400] [to hex 700]
 */
import { Run } from '../run.ts';

const f = Number(process.argv[2]);
const from = parseInt(process.argv[3] ?? '400', 16);
const to = parseInt(process.argv[4] ?? '700', 16);
const run = new Run();
run.to(f);
const r = run.m.ram;
const h = (v: number, n = 2) => v.toString(16).padStart(n, '0');
for (let a = from; a < to; a += 0x12) console.log(`$${h(a, 4)}: ${[...r.subarray(a, a + 0x12)].map((v) => h(v)).join(' ')}`);
