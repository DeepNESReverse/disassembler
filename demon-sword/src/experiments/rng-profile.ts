/**
 * Per frame of the movie on the kit machine: the main loop's RNG spins ($DE63 passes), where the
 * spin starts and ends (CPU cycle within the frame), and who reads $41 outside the loop (the RNG's users).
 *   node --experimental-strip-types --no-warnings src/experiments/rng-profile.ts [--until 1000] [--off 0] [--flags '{"dmaCycles":514}']
 */
import { Machine } from '../../libs/kit/src/machine.ts';
import { readMovie } from '../../libs/kit/src/movie.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
import { FRAME_CYCLES } from '../../libs/nes/src/nes.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const until = Number(opt('--until', '1000'));
const off = Number(opt('--off', '0'));
const flags = JSON.parse(opt('--flags', '{"dmaCycles":514}'));
const movie = readMovie(args.includes('--fm2') ? opt('--fm2', '') : undefined);
const m = new Machine(romFile(), flags);
let at = off;
let spins = 0, first = -1, exit = -1, total = 0;
const users = new Map<string, number>();
m.hooks.exec = (pc) => {
  if (pc === 0xde63) { if (first < 0) first = m.cpu.cycles; spins++; total++; }
  if (pc === 0xde73) exit = m.cpu.cycles;
};
m.hooks.read = (a) => {
  if (a === 0x41) {
    const pc = m.cpu.pc;
    if (pc < 0xde63 || pc > 0xde73) users.set(pc.toString(16), (users.get(pc.toString(16)) ?? 0) + 1);
  }
};
m.nes.beforeVblank = () => { m.nes.buttons = movie.pads[at + 1] ?? 0; at++; };
const rows: string[] = [];
while (at <= until) {
  const f0 = m.nes.frame * FRAME_CYCLES;
  spins = 0; first = -1; exit = -1; users.clear();
  m.frame(m.nes.buttons);
  rows.push(`${at - 1} spins ${spins} start ${first < 0 ? '-' : Math.round(first - f0)} exit ${exit < 0 ? '-' : Math.round(exit - f0)} $41=${m.ram[0x41].toString(16)} N=${total} L${m.ram[0x7d]} K${m.ram[0x291]} ${[...users].map(([k, v]) => k + 'x' + v).join(' ')}`);
}
console.log(rows.join('\n'));
