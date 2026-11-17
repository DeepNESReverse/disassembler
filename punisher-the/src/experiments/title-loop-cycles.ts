/**
 * How long the title screens' loops take: per NMI (`$E6E6`), the CPU cycles from it to the moment
 * the main loop next asks to wait for one (`JSR $E85D`, at `$E85D`). A loop that needs more than a
 * frame (29 780 cycles) misses the next NMI and reads the pad (`$91C3`, `$9213`) every other frame.
 *   node --experimental-strip-types --no-warnings src/experiments/title-loop-cycles.ts [from] [to]
 */
import { Run } from '../run.ts';

const [from = 180, to = 330] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
const cpu = run.m.nes.cpu as unknown as { cycles: number };
let nmiAt = -1;
let frame = from;
const rows: string[] = [];
run.m.hooks.exec = (pc) => {
  if (pc === 0xe6e6) nmiAt = cpu.cycles;
  else if (pc === 0xe85d && nmiAt >= 0) {
    rows.push(`frame ${frame}: wait asked ${cpu.cycles - nmiAt} cycles after the NMI`);
    nmiAt = -1;
  } else if (pc === 0x91c3 || pc === 0x9213) rows.push(`frame ${frame}: pad check at $${pc.toString(16)}`);
};
for (; frame <= to; frame++) run.to(frame);
console.log(rows.join('\n'));
