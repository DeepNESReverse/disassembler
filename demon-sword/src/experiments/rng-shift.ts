/**
 * Greedy repair of the RNG ($41): the game only uses its low 4 bits (D and D+16 play the same), so
 * the spins this NES is off from NesHawk show as a shift D (mod 16). Given earlier shifts
 * (--shifts "frame:D,frame:D"), try D = 1..15 more at each frame of --ats and print how far each lives:
 * where the needed extra shift appears, and how much, says how many spins (×25 cycles) we drift.
 *   node … src/experiments/rng-shift.ts --ats 1000,2000,3000,4000 [--shifts 8:0] [--until 9000] [--flags '{…}']
 */
import { Machine, saveState, loadState } from '../../libs/kit/src/machine.ts';
import { readMovie } from '../../libs/kit/src/movie.ts';
import { romFile } from '../../libs/kit/src/rom.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const ats = opt('--ats', '1000,2000,3000,4000').split(',').map(Number);
const shifts = new Map(opt('--shifts', '').split(',').filter(Boolean).map((p) => p.split(':').map(Number) as [number, number]));
const until = Number(opt('--until', '9000'));
const off = Number(opt('--off', '0'));
const ds = opt('--ds', '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15').split(',').map(Number);
const flags = JSON.parse(opt('--flags', '{"dmaCycles":514}'));
const movie = readMovie(args.includes('--fm2') ? opt('--fm2', '') : undefined);
const step = (x: number, n: number) => {
  n = ((n % 256) + 256) % 256;
  for (let i = 0; i < n; i++) x = (x * 5 + 0x13) & 255;
  return x;
};
const m = new Machine(romFile(), flags);
const s0 = saveState(m, true);
let at = off;
m.nes.beforeVblank = () => { m.nes.buttons = movie.pads[at + 1] ?? 0; at++; };
const run = (to: number, extra?: [number, number]) => {
  let prev = m.ram[0x7d];
  while (at <= to) {
    const d = (shifts.get(at) ?? 0) + (extra && extra[0] === at ? extra[1] : 0);
    if (d) m.ram[0x41] = step(m.ram[0x41], d);
    m.frame(m.nes.buttons);
    const v = m.ram[0x7d];
    if (v < prev && prev <= 9) return at - 1;
    prev = v;
  }
  return 0;
};
const base = run(until);
console.log(`base: ${base ? 'lost ' + base : 'alive'} K${m.ram[0x291]}`);
for (const t of ats) {
  if (base && t >= base) continue;
  loadState(m, s0); // from power-on again
  at = off;
  m.nes.buttons = 0;
  run(t - 1);
  const s = saveState(m, true), at0 = at, b0 = m.nes.buttons;
  const res: string[] = [];
  for (const d of ds) {
    loadState(m, s); at = at0; m.nes.buttons = b0;
    const lost = run(until, [t, d]);
    res.push(`${d}:${lost || 'alive'}`);
  }
  console.log(`at ${t}: ${res.join(' ')}`);
}
