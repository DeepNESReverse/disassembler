/**
 * What the CPU does between two movie frames, coarsely: every JSR target and every `$2002` read
 * with its cycle (from the first NMI in the range) and the PPU line it fell on, and each NMI.
 *   node --experimental-strip-types --no-warnings src/experiments/loader-trace.ts <from> <to> [max lines]
 */
import { Run } from '../run.ts';

const [from = 175, to = 180, max = 400] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
const m = run.m;
const cpu = m.nes.cpu as unknown as { cycles: number };
const ppu = m.ppu as unknown as { scanline?: number; line?: number };
const t0 = cpu.cycles;
const out: string[] = [];
let lastPc = 0;
const counts = new Map<string, number>();
m.hooks.exec = (pc) => {
  lastPc = pc;
  const op = m.peek(pc);
  if (pc === 0xe6e6) out.push(`${cpu.cycles - t0}: NMI`);
  if (op === 0x20) {
    const t = m.peek(pc + 1) | (m.peek(pc + 2) << 8);
    const k = `$${pc.toString(16)} JSR $${t.toString(16)}`;
    counts.set(k, (counts.get(k) ?? 0) + 1);
    if ((counts.get(k) ?? 0) <= 2) out.push(`${cpu.cycles - t0}: ${k}`);
  }
};
m.hooks.read = (a, v) => {
  if ((a & 0xe007) === 0x2002) {
    const k = `$${lastPc.toString(16)} reads $2002`;
    counts.set(k, (counts.get(k) ?? 0) + 1);
    if (v & 0x80) out.push(`${cpu.cycles - t0}: ${k} = ${v.toString(16)} (line ${ppu.scanline ?? ppu.line ?? '?'})`);
  }
};
run.to(to);
console.log(out.slice(0, max).join('\n'));
console.log([...counts].map(([k, n]) => `${k} ×${n}`).join('\n'));
