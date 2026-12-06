/**
 * Which NMI path each frame takes (S: the sprite-0 wait at $DF50, n: another path, -: no NMI),
 * with the spins that frame, on the d512 run with RNG shift 12 at frame 8; prints runs of
 * frames without the sprite-0 wait (the frames whose spin count rests on the whole frame's timing).
 *   node … src/experiments/nmi-paths.ts [--until 3200] [--d 12] [--flags '{}']
 */
import { Machine } from '../../libs/kit/src/machine.ts';
import { readMovie } from '../../libs/kit/src/movie.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const until = Number(opt('--until', '3200')), D = Number(opt('--d', '12'));
const movie = readMovie();
const m = new Machine(romFile(), JSON.parse(opt('--flags', '{}')));
const step = (x: number, n: number) => { for (let i = 0; i < n; i++) x = (x * 5 + 0x13) & 255; return x; };
let at = 0, nmi = false, s0 = false, spins = 0;
m.hooks.exec = (pc) => { if (pc === 0xdf2a) nmi = true; if (pc === 0xdf50) s0 = true; if (pc === 0xde63) spins++; };
m.nes.beforeVblank = () => { m.nes.buttons = movie.pads[at + 1] ?? 0; at++; };
let s = '';
const sp: number[] = [];
while (at <= until) {
  if (at === 8 && D) m.ram[0x41] = step(m.ram[0x41], D);
  nmi = s0 = false; spins = 0;
  m.frame(m.nes.buttons);
  s += !nmi ? '-' : s0 ? 'S' : 'n';
  sp.push(spins);
}
// runs of non-S frames
const runs: string[] = [];
let i = 0;
while (i < s.length) {
  if (s[i] !== 'S') { let j = i; let tot = 0; while (j < s.length && s[j] !== 'S') tot += sp[j++]; runs.push(`${i}-${j - 1}(${s.slice(i, Math.min(j, i + 6))}${j - i > 6 ? '…' : ''} spins ${tot})`); i = j; } else i++;
}
console.log(runs.join(' '));
