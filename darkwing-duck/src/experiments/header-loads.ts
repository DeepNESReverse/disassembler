/**
 * Every call of the area header loader `$D903` (A/Y = the header's address in PRG bank 2) over the
 * run, with the stage `$72`, the part `$73`, the scene `$71` and who called it.
 *   node --experimental-strip-types --no-warnings src/experiments/header-loads.ts [to]
 */
import { Run } from '../run.ts';

const run = new Run();
const to = Number(process.argv[2] ?? run.pads.length - 1);
const cpu = run.m.nes.cpu as unknown as { a: number; x: number; y: number; s: number };
const h = (v: number, n = 2) => v.toString(16).padStart(n, '0');
const exec = run.m.hooks.exec;
run.m.hooks.exec = (pc) => {
  exec?.(pc);
  if (pc !== 0xd903) return;
  const s = cpu.s;
  const ret = (run.m.ram[0x100 + ((s + 1) & 0xff)] | (run.m.ram[0x100 + ((s + 2) & 0xff)] << 8)) - 2;
  const r = run.m.ram;
  console.log(
    `frame ${run.frame + 1}: header $${h(cpu.y)}${h(cpu.a)} stage ${r[0x72]} part ${r[0x73]} scene $${h(r[0x71])} $e4 ${h(r[0xe4])} from $${h(ret, 4)}`,
  );
};
run.to(to);
