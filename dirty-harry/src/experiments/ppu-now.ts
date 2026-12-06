/**
 * The CHR slots (1 KB each, offset into CHR ROM), the palette and $2000 after movie frame f.
 *   node --experimental-strip-types --no-warnings src/experiments/ppu-now.ts <frame> …
 */
import { Run } from '../../libs/kit/src/run.ts';

const run = new Run();
const h = (n: number) => n.toString(16).padStart(2, '0');
for (const f of process.argv.slice(2).map(Number)) {
  run.to(f);
  const mp = run.m.nes.mapper as { chrAt(a: number): number };
  const slots = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (mp.chrAt(i * 0x400) >> 10).toString(16));
  const r = run.m.ram;
  console.log(`${f}: chr1k ${slots.join(' ')} ctrl ${h(run.m.ppu.ctrl)} pal ${[...run.m.ppu.palette].map(h).join('')} cam ${h(r[7])}${h(r[6])} y ${h(r[8])} ca ${r[0xca]} area ${r[0x526]} 61d ${r[0x61d]} 61e ${r[0x61e]} e6 ${h(r[0xe7])}${h(r[0xe6])} ea ${h(r[0xeb])}${h(r[0xea])}`);
}
