/**
 * The level loader's header copy (`$C1B6-$C1BE`: 20 bytes from `($00)` in PRG bank 4 to `$4B-$5E`)
 * as the run does it for each level: where the header lies, the X the loader indexed its tables
 * with and the 20 bytes.
 *   node --experimental-strip-types --no-warnings src/experiments/level-header.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
const seen = new Set<string>();
run.m.hooks.exec = (pc) => {
  if (pc === 0xc180) {
    const r = run.m.ram;
    console.log(`frame ${run.frame + 1}: $C180 X=${h(run.m.cpu.x)} level $C8=${r[0xc8]} bank $12=${r[0x12]}`);
  }
  if (pc === 0xc1c0) {
    const r = run.m.ram;
    const bytes = [...r.subarray(0x4b, 0x5f)].map((v) => h(v)).join(' ');
    const k = `${r[0xc8]} ${bytes}`;
    if (!seen.has(k)) {
      seen.add(k);
      console.log(`  header at $${h(r[1])}${h(r[0])}: ${bytes}`);
    }
  }
};
run.to(run.pads.length - 1);
