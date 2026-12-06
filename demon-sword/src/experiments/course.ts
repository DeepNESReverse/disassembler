/**
 * The run's course on a machine: every --every frames the camera x ($83:$82), lives $7D, kills $0291,
 * boss HP $0366, item $0262, and the RNG total spins N mod 16.
 *   node … src/experiments/course.ts --flags '{…}' [--until 6000] [--every 100] [--off 0] [--fm2 f]
 */
import { Machine } from '../../libs/kit/src/machine.ts';
import { readMovie } from '../../libs/kit/src/movie.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const until = Number(opt('--until', '6000')), every = Number(opt('--every', '100')), off = Number(opt('--off', '0'));
const flags = JSON.parse(opt('--flags', '{}'));
const D = Number(opt('--d', '0')); // RNG steps added at frame 8 (d-grid.ts)
const shifts = new Map(opt('--shifts', '').split(',').filter(Boolean).map((p) => p.split(':').map(Number) as [number, number]));
if (D) shifts.set(8, D);
const step = (x: number, n: number) => { for (let i = 0; i < n; i++) x = (x * 5 + 0x13) & 255; return x; };
const movie = readMovie(args.includes('--fm2') ? opt('--fm2', '') : undefined);
const m = new Machine(romFile(), flags);
let at = off;
m.nes.beforeVblank = () => { m.nes.buttons = movie.pads[at + 1] ?? 0; at++; };
const h = (a: number) => m.ram[a].toString(16).padStart(2, '0');
const out: string[] = [];
let prevL = -1;
while (at <= until) {
  if (shifts.has(at)) m.ram[0x41] = step(m.ram[0x41], shifts.get(at)!);
  m.frame(m.nes.buttons);
  if (m.ram[0x7d] !== prevL) { out.push(`[${at - 1} L${prevL}->${m.ram[0x7d]}]`); prevL = m.ram[0x7d]; }
  if ((at - 1) % every === 0) out.push(`${at - 1}:${h(0x83)}${h(0x82)} s${m.ram[0x57]} L${m.ram[0x7d]} K${m.ram[0x291]}`);
}
console.log(out.join(' '));
