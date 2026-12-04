/**
 * The stage records the run goes through: every new value of the record pointer `$4B/$4C` (set at
 * `$C165` for the first stage, `$C1D4`/`$C1E8` after a big stage, `$E2A3` at a stage's exit), with
 * the bank at the address, the first 32 bytes there and the stage `$000D` a little later.
 *   node --experimental-strip-types --no-warnings src/experiments/records-on-run.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const hex = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
let last = -1;
const end = run.pads.length - 1;
while (run.frame < end) {
  run.to(run.frame + 1);
  const p = run.m.ram[0x4b] | (run.m.ram[0x4c] << 8);
  if (p === last || p === 0) continue;
  last = p;
  const off = run.m.prgOffset(p);
  const bytes = Array.from({ length: 32 }, (_, i) => hex(run.m.peek(p + i))).join(' ');
  console.log(`${run.frame}: $${hex(p, 4)} (prg ${hex(off, 5)}) stage ${hex(run.m.ram[0x0d])}  ${bytes}`);
}
