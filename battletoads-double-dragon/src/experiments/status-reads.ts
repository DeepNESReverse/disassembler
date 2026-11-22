/**
 * The `$2002` reads of the run on the frames given: line, dot and value.
 *   node --experimental-strip-types --no-warnings src/experiments/status-reads.ts <from> <to> [pc hex]
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const only = process.argv[4] ? parseInt(process.argv[4], 16) : -1;
const run = new Run();
run.to(from - 1);
let pc = 0;
const exec = run.m.hooks.exec;
run.m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const LINE = 341 / 3;
run.m.hooks.read = (a, v) => {
  if ((a & 0xe007) !== 0x2002 || (only >= 0 && pc !== only)) return;
  const c = run.m.cpu.cycles - run.m.nes.frame * 29780.5;
  const line = Math.floor(c / LINE);
  console.log(`f${run.frame} $${pc.toString(16)} line ${line} dot ${((c - line * LINE) * 3).toFixed(1)} = ${v.toString(16)}`);
};
run.to(to);
