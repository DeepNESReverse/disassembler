/**
 * Who writes the sound chip (STATUS §7): every `$4000-$4013/$4015` write between two movie frames,
 * grouped by the instruction and by the chain of return addresses on the stack (the callers),
 * with the bank the instruction is in.
 *   node --experimental-strip-types --no-warnings src/experiments/apu-callers.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
run.to(from);
const h = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
const groups = new Map<string, { n: number; regs: Set<number>; frames: Set<number> }>();
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a < 0x4000 || a > 0x4015 || a === 0x4014) return;
  const s = m.cpu.s;
  const chain: string[] = [];
  for (let k = 1; k + 1 <= 0xff - s && chain.length < 4; k += 2) {
    const ret = ((m.ram[0x100 + ((s + k + 1) & 0xff)] << 8) | m.ram[0x100 + ((s + k) & 0xff)]) - 2;
    chain.push(h(ret));
  }
  const key = `${h(pc)} (prg ${h(m.prgOffset(pc), 5)}) via ${chain.join(' < ')}`;
  if (!groups.has(key)) groups.set(key, { n: 0, regs: new Set(), frames: new Set() });
  const g = groups.get(key)!;
  g.n++;
  g.regs.add(a & 0x1f);
  g.frames.add(run.frame);
};
run.to(to);
for (const [k, g] of [...groups].sort((a, b) => b[1].n - a[1].n).slice(0, 200)) {
  console.log(`${g.n} writes, ${g.frames.size} frames, regs ${[...g.regs].sort((a, b) => a - b).map((r) => h(r, 2)).join(',')}: ${k}`);
}
