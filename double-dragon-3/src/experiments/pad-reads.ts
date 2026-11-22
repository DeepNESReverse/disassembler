/**
 * The pad reads ($4016/$4017) and strobes of the run on the frames given: line, value, and the
 * pads the run holds then.
 *   node --experimental-strip-types --no-warnings src/experiments/pad-reads.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
const out: string[] = [];
run.m.hooks.read = (a, v) => {
  if (a === 0x4016 || a === 0x4017) out.push(`f${run.frame} l${run.m.nes.line} r${a.toString(16)}=${v.toString(16)}`);
};
run.m.hooks.write = (a, v) => {
  if (a === 0x4016) out.push(`f${run.frame} l${run.m.nes.line} strobe ${v} pads ${run.m.nes.buttons.toString(16)}/${run.m.buttons2.toString(16)}`);
};
run.to(to);
console.log(out.join('\n'));
