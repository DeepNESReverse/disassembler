/**
 * Where this NES raises the sprite-0 flag on the frames given (machine.ts with SPRITE0_LOG=1).
 *   SPRITE0_LOG=1 node --experimental-strip-types --no-warnings src/experiments/sprite0-log.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
const log = console.log;
console.log = () => {};
run.to(from - 1);
console.log = log;
run.to(to);
