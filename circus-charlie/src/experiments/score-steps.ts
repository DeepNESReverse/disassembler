/**
 * Every change of the score over a stretch of the run, with the frame: what each thing is worth
 * (STATUS §9). The score is BCD, `$5F` the first two digits, `$5D` the last two.
 *   node --experimental-strip-types --no-warnings src/experiments/score-steps.ts <from> <to>
 */
import { Core, parseRom } from '../../libs/nes-explorer/src/core/core.ts';
import { readMovie } from '../movie.ts';
import { romFile } from '../rom.ts';

const [from, to] = process.argv.slice(2).map(Number);
const bcd = (v: number) => (v >> 4) * 10 + (v & 15);
const core = new Core(parseRom(romFile()));
let last = 0;
const steps: string[] = [];
for (const f of readMovie()) {
  if (f.frame > to) break;
  core.buttons = f.buttons;
  core.runFrame();
  const s = bcd(core.ram[0x5f]) * 10000 + bcd(core.ram[0x5e]) * 100 + bcd(core.ram[0x5d]);
  if (f.frame >= from && s !== last) {
    const used = [0x20, 0x30, 0x40, 0x50, 0x60].filter((o) => core.ram[0x70 + o]).map((o) => `${o >> 4}:${core.ram[0x71 + o].toString(16)}`);
    steps.push(`${f.frame} +${s - last} (records ${used.join(' ')})`);
  }
  last = s;
}
console.log(steps.join('\n'));
