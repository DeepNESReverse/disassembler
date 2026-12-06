/**
 * One machine variant × the 16 RNG classes D (steps added to $41 at frame 8: stands for the
 * power-on alignment, which only shifts the RNG's spin count): how far the TAS goes in each —
 * the first life lost, the camera x ($83:$82) at a few frames, the kills.
 *   node … src/experiments/d-grid.ts --name x --flags '{…}' [--until 2600] [--off 0] [--padsAt 241]
 */
import { Machine, saveState, loadState } from '../../libs/kit/src/machine.ts';
import { readMovie } from '../../libs/kit/src/movie.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const until = Number(opt('--until', '2600')), off = Number(opt('--off', '0'));
const name = opt('--name', 'x');
const flags = JSON.parse(opt('--flags', '{}'));
const pads240 = opt('--padsAt', '241') === '240';
const marks = opt('--marks', '1000,1700,2600').split(',').map(Number);
const movie = readMovie(args.includes('--fm2') ? opt('--fm2', '') : undefined);
const step = (x: number, n: number) => { for (let i = 0; i < n; i++) x = (x * 5 + 0x13) & 255; return x; };
const m = new Machine(romFile(), flags);
let at = off;
const next = () => { m.nes.buttons = movie.pads[at + 1] ?? 0; at++; };
if (pads240) m.atFrameStart = next; else m.nes.beforeVblank = next;
while (at < 8) m.frame(m.nes.buttons);
const s = saveState(m, true), at0 = at, b0 = m.nes.buttons;
const rows: string[] = [];
for (let d = 0; d < 16; d++) {
  loadState(m, s); at = at0; m.nes.buttons = b0;
  m.ram[0x41] = step(m.ram[0x41], d);
  let lost = 0, prev = m.ram[0x7d];
  const cam: string[] = [];
  while (at <= until) {
    m.frame(m.nes.buttons);
    const v = m.ram[0x7d];
    if (v < prev && prev <= 9 && !lost) lost = at - 1;
    prev = v;
    if (marks.includes(at - 1)) cam.push((m.ram[0x83] * 256 + m.ram[0x82]).toString(16));
    if (lost) break;
  }
  rows.push(`${name} D${d}: ${lost ? 'lost ' + lost : 'alive'} cam ${cam.join(',')} K${m.ram[0x291]}`);
}
console.log(rows.join('\n'));
