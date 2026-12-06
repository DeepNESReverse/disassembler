/**
 * The RNG's course on a machine variant: total spins N (main loop passes at $DE63) at each RNG use
 * ($E25C called) up to --until, printed as frame:N. Two variants on the same path compare by N's
 * difference mod 16 (the game uses only the low 4 bits).
 *   node … src/experiments/rng-sig.ts --until 4400 --flags '{…}' [--off 0] > runs/sig_x.txt
 */
import { Machine } from '../../libs/kit/src/machine.ts';
import { readMovie } from '../../libs/kit/src/movie.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const until = Number(opt('--until', '4400'));
const off = Number(opt('--off', '0'));
const flags = JSON.parse(opt('--flags', '{}'));
const movie = readMovie(args.includes('--fm2') ? opt('--fm2', '') : undefined);
const m = new Machine(romFile(), flags);
let at = off, n = 0;
const out: string[] = [];
m.hooks.exec = (pc) => {
  if (pc === 0xde63) n++;
  else if (pc === 0xe25c) out.push(`${at}:${n}:${m.ram[0x41] & 15}`);
};
m.nes.beforeVblank = () => { m.nes.buttons = movie.pads[at + 1] ?? 0; at++; };
while (at <= until) m.frame(m.nes.buttons);
console.log(out.join('\n'));
