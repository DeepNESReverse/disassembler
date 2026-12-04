/**
 * How close each frame's work comes to the NMI: the CPU cycles from the main loop's arrival at its
 * wait (`$F404 CMP $0510`) to the next NMI. A frame whose work ends a few cycles before the NMI here
 * lags in an emulator a few cycles slower (FCEUX lags on frame 42150, this NES does not; sync.ts).
 *   node --experimental-strip-types --no-warnings src/experiments/wait-margin.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
const cpu = (run.m.nes as unknown as { cpu: { cycles: number } }).cpu;
let waitAt = -1;
let lastPc = 0;
run.m.hooks.exec = (pc) => {
  if (pc === 0xf404 && lastPc !== 0xf407 && waitAt < 0) waitAt = cpu.cycles;
  lastPc = pc;
};
// The NMI vector, in the fixed last bank.
const prg = run.m.cart.prg;
const nmi = prg[prg.length - 6] | (prg[prg.length - 5] << 8);
const exec = run.m.hooks.exec;
run.m.hooks.exec = (pc) => {
  if (pc === nmi) {
    const margin = waitAt < 0 ? 'no wait (lag)' : `${cpu.cycles - waitAt} cycles`;
    if (run.frame >= from) console.log(`frame ${run.frame}: NMI at ${cpu.cycles}, wait reached ${margin} before ($0510=${run.m.ram[0x510].toString(16)})`);
    waitAt = -1;
  }
  exec!(pc);
};
run.to(to);
