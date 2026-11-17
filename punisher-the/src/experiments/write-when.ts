/**
 * When a RAM cell is written between two movie frames: the frame, the scanline and CPU cycles into
 * it, the instruction and the value.
 *   node --experimental-strip-types --no-warnings src/experiments/write-when.ts <from> <to> <cell hex> …
 */
import { Run } from '../run.ts';

const [from, to, ...cells] = process.argv.slice(2);
const want = new Set(cells.map((c) => parseInt(c, 16)));
const run = new Run();
run.to(Number(from) - 1);
const nes = run.m.nes as unknown as { line: number; frame: number; cpu: { cycles: number } };
let lastPc = 0;
run.m.hooks.exec = (pc) => (lastPc = pc);
run.m.hooks.write = (a, v) => {
  if (a < 0x2000 && want.has(a & 0x7ff))
    console.log(`movie frame ${run.frame + (nes.line >= 241 ? 1 : 0)} line ${nes.line}: $${lastPc.toString(16)} writes $${(a & 0x7ff).toString(16)}=${v.toString(16)}`);
};
run.to(Number(to));
