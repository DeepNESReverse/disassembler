/**
 * The NMI handler's timeline on frames --from..--to (d512 + RNG shift --d at frame 8): for each event
 * the frame, line and dot (this NES's grid): NMI entry $DF2A, the $50/$48 tests, the sprite-0 waits
 * ($DF50 first reach, $DF55 first = clear seen, $DF5A = hit seen), RTI $DF83, the spin's exit $DE73.
 */
import { Machine } from '../../libs/kit/src/machine.ts';
import { readMovie } from '../../libs/kit/src/movie.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
import { FRAME_CYCLES } from '../../libs/nes/src/nes.ts';
const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const from = Number(opt('--from', '2850')), to = Number(opt('--to', '2860')), D = Number(opt('--d', '12'));
const movie = readMovie();
const m = new Machine(romFile(), JSON.parse(opt('--flags', '{}')));
const step = (x: number, n: number) => { for (let i = 0; i < n; i++) x = (x * 5 + 0x13) & 255; return x; };
let at = 0;
const names: Record<number, string> = { 0xdf2a: 'NMI', 0xdf84: 'reentry', 0xdfa8: '$50path', 0xdf50: 'wait', 0xdf55: 'clear', 0xdf5a: 'hit', 0xdf83: 'RTI', 0xde73: 'exit', 0xde63: '' };
let lastPc = -1, spins = 0;
const where = () => {
  const c = m.cpu.cycles - m.nes.frame * FRAME_CYCLES;
  const line = Math.floor(c / (341 / 3));
  return `${line}:${Math.round((c - line * 341 / 3) * 3)}`;
};
const log: string[] = [];
m.hooks.exec = (pc) => {
  if (at < from || at > to) return;
  if (pc === 0xde63) { spins++; return; }
  const n = names[pc];
  if (n && !(pc === lastPc && (pc === 0xdf50 || pc === 0xdf55))) {
    if (n === 'exit') { log.push(`spins ${spins}`); spins = 0; }
    log.push(`${n}@${where()}${n === 'NMI' ? ` $50=${m.ram[0x50]} $48=${m.ram[0x48]} $44=${m.ram[0x44].toString(16)}` : ''}`);
  }
  if (n !== undefined) lastPc = pc;
};
m.nes.beforeVblank = () => { m.nes.buttons = movie.pads[at + 1] ?? 0; at++; };
while (at <= to) {
  if (at === 8 && D) m.ram[0x41] = step(m.ram[0x41], D);
  if (at >= from) log.push(`\n[frame ${m.nes.frame} movie ${at}]`);
  m.frame(m.nes.buttons);
}
console.log(log.join(' '));
