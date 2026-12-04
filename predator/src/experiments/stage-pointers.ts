/**
 * Each stage's level pointers as the column builder (`$C811`-`$C8C0`) reads them, some frames into
 * the stage on the run: the block table `$18/$19`, the column records `$1A/$1B`, the attribute
 * columns `$1C/$1D`, the width mask `$0587`, the camera `$15/$16`, the PRG bank at `$8000` and the
 * CHR banks (MMC1 registers as the mapper holds them).
 *   node --experimental-strip-types --no-warnings src/experiments/stage-pointers.ts [delay]
 */
import { Run } from '../run.ts';
import { STARTS } from './stage-starts.ts';

const delay = Number(process.argv[2] ?? 200);
const run = new Run();
const hex = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
const w = (a: number) => run.m.ram[a] | (run.m.ram[a + 1] << 8);
for (const s of STARTS) {
  run.to(s + delay);
  const r = run.m.ram;
  const mapper = run.m.nes.mapper as unknown as Record<string, unknown>;
  console.log(
    `stage ${hex(r[0x0d])} @${s + delay}: blocks $${hex(w(0x18), 4)} columns $${hex(w(0x1a), 4)} attrs $${hex(w(0x1c), 4)} mask ${hex(r[0x587])} cam ${w(0x15)} bank8000 ${run.m.prgOffset(0x8000) >> 14} chr ${[mapper.ctrl, mapper.chr0, mapper.chr1].map((x) => hex(x as number)).join(' ')}`,
  );
}
