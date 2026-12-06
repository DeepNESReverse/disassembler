/**
 * How far the TAS lives if the RNG ($41, an LCG x*5+$13 stepped by the main loop's spin) is moved by
 * a constant number of steps D at frame --at: D stands for the spins this NES makes more or fewer
 * than NesHawk. Prints for each D the frame the first life is lost (or "alive") and kills at the end.
 *   node … src/experiments/rng-offset.ts --from -128 --to 127 [--at 8] [--until 6000] [--flags '{…}'] [--off 0]
 */
import { Machine, saveState, loadState } from '../../libs/kit/src/machine.ts';
import { readMovie } from '../../libs/kit/src/movie.ts';
import { romFile } from '../../libs/kit/src/rom.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const from = Number(opt('--from', '-8')), to = Number(opt('--to', '8'));
const atFrame = Number(opt('--at', '8'));
const until = Number(opt('--until', '6000'));
const off = Number(opt('--off', '0'));
const flags = JSON.parse(opt('--flags', '{"dmaCycles":514}'));
const movie = readMovie(args.includes('--fm2') ? opt('--fm2', '') : undefined);
const step = (x: number, n: number) => {
  for (let i = 0; i < n; i++) x = (x * 5 + 0x13) & 255;
  for (let i = 0; i > n; i--) x = (205 * (x - 0x13)) & 255;
  return x;
};
const m = new Machine(romFile(), flags);
let at = off;
m.nes.beforeVblank = () => { m.nes.buttons = movie.pads[at + 1] ?? 0; at++; };
while (at < atFrame) m.frame(m.nes.buttons);
const s = saveState(m, true);
const at0 = at, b0 = m.nes.buttons;
for (let d = from; d <= to; d++) {
  loadState(m, s); at = at0; m.nes.buttons = b0;
  m.ram[0x41] = step(m.ram[0x41], d);
  let lost = 0, prev = m.ram[0x7d];
  while (at <= until) {
    m.frame(m.nes.buttons);
    const v = m.ram[0x7d];
    if (v < prev && prev <= 9 && !lost) { lost = at - 1; break; }
    prev = v;
  }
  console.log(`D ${d}: ${lost ? `lost ${lost}` : 'alive'} K${m.ram[0x291]}`);
}
