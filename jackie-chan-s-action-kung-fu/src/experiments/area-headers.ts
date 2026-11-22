/**
 * Every area header the run loads (STATUS §4): the loader at `$B8D4` (PRG 0x178D4) reads it through
 * `($75)`, bank `$87` at `$8000`. Printed per load: the frame, `$C5`, the bank, the header's address
 * and its first 32 bytes, and after the load (next frame) the cells it set.
 *   node --experimental-strip-types --no-warnings src/experiments/area-headers.ts [from] [to]
 */
import { runNear } from '../state-cache.ts';

const from = Number(process.argv[2] ?? 0);
const to = Number(process.argv[3] ?? 59427);
const run = runNear(from);
run.to(from);
const m = run.m;
const h = (v: number, n = 2) => v.toString(16).padStart(n, '0');
let pending: number | null = null;
m.hooks.exec = (pc) => {
  if (pc !== 0xb8d4 || m.prgOffset(pc) !== 0x178d4) return;
  const at = m.ram[0x75] | (m.ram[0x76] << 8);
  const bytes = Array.from({ length: 32 }, (_, i) => h(m.peek(at + i))).join(' ');
  console.log(`frame ${run.frame + 1} $C5=${h(m.ram[0xc5])} bank8000=${h(m.bankAt(0x8000))} $87=${h(m.ram[0x87])} header $${h(at, 4)} (PRG ${h(m.prgOffset(at), 5)}): ${bytes}`);
  pending = run.frame + 2;
};
while (run.frame < to) {
  run.to(run.frame + 1);
  if (pending !== null && run.frame >= pending) {
    const cells = [0x21, 0x22, 0x7d, 0x7e, 0x81, 0x82, 0x7f, 0x80, 0x8a, 0x8b, 0xac, 0xad, 0x7c, 0xb3, 0xb4, 0x59, 0x5a, 0xb0, 0xb1, 0xb2, 0xc3, 0x78, 0x79, 0x7a, 0x7b, 0x62, 0x63, 0xab];
    console.log(`   after: ${cells.map((a) => `${h(a)}=${h(m.ram[a])}`).join(' ')}`);
    pending = null;
  }
}
