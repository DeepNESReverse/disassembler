/**
 * Where the game draws a random number: every run of `$EB36` (the LFSR on `$79`, STATUS §2) between
 * two movie frames, with the frame, `$79` before it, the caller (the return address on the stack)
 * and the stage. FCEUX's run by default; `DMA=q` etc. plays a timed one (`timing-try.ts`).
 *   node --experimental-strip-types --no-warnings src/experiments/rng-calls.ts <from> <to> [--count]
 * `--count`: only how many calls each caller made.
 */
import { Run } from '../run.ts';
import { timedRun } from './timing-try.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const countOnly = process.argv.includes('--count');
const run = process.env.DMA
  ? timedRun(process.env.DMA, Number(process.env.NMI ?? 0), Number(process.env.LEAD ?? 0))
  : new Run();
run.to(from - 1);
const m = run.m as unknown as {
  hooks: { exec?: (pc: number) => void };
  nes: { cpu: { s: number } };
  ram: Uint8Array;
};
const byCaller = new Map<number, number>();
m.hooks.exec = (pc) => {
  if (pc !== 0xeb36) return;
  const s = m.nes.cpu.s;
  const ret = (m.ram[0x100 + ((s + 1) & 0xff)] | (m.ram[0x100 + ((s + 2) & 0xff)] << 8)) - 2;
  byCaller.set(ret, (byCaller.get(ret) ?? 0) + 1);
  if (!countOnly)
    console.log(
      `frame ${run.frame + 1}: $79=${m.ram[0x79].toString(16).padStart(2, '0')} from $${ret.toString(16).toUpperCase()} stage ${m.ram[0xb2]}`,
    );
};
run.to(to);
for (const [c, n] of [...byCaller].sort((a, b) => b[1] - a[1]))
  console.log(`$${c.toString(16).toUpperCase()}: ${n}`);
