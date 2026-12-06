/**
 * Every $4016/$4017 read and strobe write here on frames <from>..<to>: frame, line, cycle - K (FCEUX's
 * cycle count), PC, value — to set beside FCEUX's trace (fceux/trace, CAPTURE_TRACE_REGS=1).
 *   node --experimental-strip-types --no-warnings src/experiments/pad-reads.ts <from> <to> [K=27280]
 */
import { Run } from '../../libs/kit/src/run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const K = Number(process.env.K ?? 27280);
const run = new Run();
run.to(from - 1);
const m = run.m;
let pc = 0;
m.hooks.exec = (p) => { pc = p; };
m.hooks.read = (a, v) => {
  if (a === 0x4016 || a === 0x4017) console.log(`${run.frame} line ${m.nes.line} c ${m.cpu.cycles - K} $${pc.toString(16)} read ${a.toString(16)} = ${v.toString(16)} btn ${m.nes.buttons.toString(16)}`);
};
const w = m.hooks.write;
m.hooks.write = (a, v) => {
  if (a === 0x4016) console.log(`${run.frame} line ${m.nes.line} c ${m.cpu.cycles - K} $${pc.toString(16)} write 4016 = ${v} btn ${m.nes.buttons.toString(16)}`);
  w?.(a, v);
};
run.to(to);
