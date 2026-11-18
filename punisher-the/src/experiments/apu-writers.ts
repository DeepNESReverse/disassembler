/**
 * Who writes the sound chip between two movie frames: the instruction, its PRG offset, the
 * registers and how many writes, and the routine's caller chain (the return addresses on the stack).
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/experiments/apu-writers.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = Run.at(from);
const m = run.m;
const by = new Map<string, { n: number; regs: Set<number>; frames: Set<number> }>();
m.hooks.write = (a) => {
  if (a < 0x4000 || a > 0x4013) return;
  const cpu = m.nes.cpu;
  const ret = [1, 3, 5].map((i) => {
    const lo = m.peek(0x100 + ((cpu.s + i) & 0xff));
    const hi = m.peek(0x100 + ((cpu.s + i + 1) & 0xff));
    return (((hi << 8) | lo) + 1).toString(16);
  });
  const k = `$${m.pc.toString(16)} (prg ${m.prgOffset(m.pc).toString(16)}) from ${ret.join(' < ')}`;
  if (!by.has(k)) by.set(k, { n: 0, regs: new Set(), frames: new Set() });
  const e = by.get(k)!;
  e.n++;
  e.regs.add(a & 0xff);
  e.frames.add(run.frame);
};
run.to(to);
for (const [k, e] of [...by].sort((p, q) => q[1].n - p[1].n))
  console.log(`${String(e.n).padStart(6)} ${k}  regs ${[...e.regs].sort((p, q) => p - q).map((r) => r.toString(16)).join(',')}  frames ${e.frames.size}`);
