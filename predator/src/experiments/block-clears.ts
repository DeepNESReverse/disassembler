/**
 * Every block the game changes in play over the run: `$DF62` stores block Y into the column cache
 * (`$0300-$04FF`, 16 bytes per 32-px column, the 13 blocks at bytes 2-14) at the place `$00/$01`
 * (x, row) — the only mismatches of check.ts (STATUS §5). Printed with the caller (the return
 * address on the stack) and the stage, section and world place.
 *   node --experimental-strip-types --no-warnings src/experiments/block-clears.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const m = run.m;
const hex = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
const callers = new Map<string, number>();
m.hooks.exec = (pc) => {
  if (pc !== 0xdf62) return;
  const sp = m.cpu.s;
  const ret = ((m.ram[0x100 + ((sp + 1) & 0xff)] | (m.ram[0x100 + ((sp + 2) & 0xff)] << 8)) + 1) & 0xffff;
  const key = `stage ${hex(m.ram[0x0d])}.${m.ram[0x17]} caller $${hex(ret - 3, 4)} block ${hex(m.cpu.y)}`;
  if (!callers.has(key)) console.log(`frame ${run.frame + 1}: ${key}, x ${m.ram[0] | (m.ram[1] << 8)} y-byte ${hex(m.cpu.a)}`);
  callers.set(key, (callers.get(key) ?? 0) + 1);
};
run.to(run.pads.length - 1);
for (const [k, n] of callers) console.log(`${n} × ${k}`);
