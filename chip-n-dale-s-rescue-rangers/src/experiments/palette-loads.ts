/**
 * Every call of the palette loader `$C2F7` (A = palette number; 16 bytes from `$C344 + 16 A` to the
 * background half of `$0300`/`$0320`) over the run, with the zone `$31`, the screen index `$22` and
 * who called it.
 *   node --experimental-strip-types --no-warnings src/experiments/palette-loads.ts [to]
 */
import { Run } from '../run.ts';

const run = new Run();
const to = Number(process.argv[2] ?? run.pads.length - 1);
const cpu = run.m.nes.cpu as unknown as { a: number; s: number };
const exec = run.m.hooks.exec;
run.m.hooks.exec = (pc) => {
  exec?.(pc);
  if (pc !== 0xc2f7) return;
  const s = cpu.s;
  const ret = (run.m.ram[0x100 + ((s + 1) & 0xff)] | (run.m.ram[0x100 + ((s + 2) & 0xff)] << 8)) - 2;
  console.log(`frame ${run.frame}: palette ${cpu.a} zone $${run.m.ram[0x31].toString(16)} screen idx $${run.m.ram[0x22].toString(16)} from $${ret.toString(16)}`);
};
run.to(to);
