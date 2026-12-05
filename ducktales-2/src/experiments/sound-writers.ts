/**
 * Who writes the sound chip over the whole run (STATUS §6): per instruction (its PRG offset) and the
 * CPU's X, the registers written and how often. The driver (bank 0) writes every voice from
 * `$8159/$8168/$818F/$8198` with the stream in X: 0-3 the music, 4-5 the effects.
 *   node --experimental-strip-types --no-warnings src/experiments/sound-writers.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const m = run.m;
const cpu = m.nes.cpu as unknown as { x: number };
let pc = 0;
const by = new Map<string, Map<number, number>>();
m.hooks.exec = (p) => {
  pc = p;
};
m.hooks.write = (a) => {
  if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
  const k = `prg ${m.prgOffset(pc).toString(16)} X=${cpu.x.toString(16)}`;
  const regs = by.get(k) ?? by.set(k, new Map()).get(k)!;
  regs.set(a - 0x4000, (regs.get(a - 0x4000) ?? 0) + 1);
};
run.to(run.pads.length - 1);
for (const [k, regs] of [...by].sort())
  console.log(`${k}: ${[...regs].map(([r, n]) => `$40${r.toString(16).padStart(2, '0')}×${n}`).join(' ')}`);
