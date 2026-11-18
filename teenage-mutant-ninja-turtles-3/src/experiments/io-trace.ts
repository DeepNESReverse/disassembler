/**
 * Every read of $4016/$4017 (and what it answered) on movie frames <from>..<to>, with the PC and line.
 *   node --experimental-strip-types --no-warnings src/experiments/io-trace.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
let pc = 0;
run.m.hooks.exec = (p) => (pc = p);
run.m.hooks.read = (a, v) => {
  if (a === 0x4016 || a === 0x4017)
    console.log(
      `frame ${run.frame + 1} line ${run.m.nes.line} $${pc.toString(16)}: $${a.toString(16)} = ${v.toString(16)}  pads ${run.m.nes.buttons.toString(16)}/${run.m.buttons2.toString(16)}`,
    );
};
run.to(to);
