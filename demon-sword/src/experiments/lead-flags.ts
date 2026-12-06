/**
 * Which machine (flags) and which start (the movie's offset) let the BizHawk TAS live through the
 * first stage here: the movie played straight from its .fm2 (as replay.ts does), the lives `$7D`
 * watched; prints the frame the first life is lost (FCEUX's capture: 906) or "alive", then the lives
 * (L, `$7D`) and the kills (K, `$0291`) at --until.
 *   node --experimental-strip-types --no-warnings src/experiments/lead-flags.ts [--until 2600] [--offs -2,-1,0,1,2,3] [--fm2 fceux/x.fm2]
 */
import { Machine } from '../../libs/kit/src/machine.ts';
import { readMovie } from '../../libs/kit/src/movie.ts';
import { romFile } from '../../libs/kit/src/rom.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const until = Number(opt('--until', '2600'));
const offs = opt('--offs', '-2,-1,0,1,2,3').split(',').map(Number);
const movie = readMovie(args.includes('--fm2') ? opt('--fm2', '') : undefined);

const hw = { fceuxClock: false, lazyClear: false, fceuxStatus: false, fceuxFrame: false };
const variants: Record<string, Record<string, unknown>> = {
  dma514: { dmaCycles: 514 },
  par1: { dmaParity: 1 },
  par2: { dmaParity: 2 },
  clock0par1: { fceuxClock: false, dmaParity: 1 },
  clock0par2: { fceuxClock: false, dmaParity: 2 },
  hwPar1: { ...hw, dmaParity: 1 },
  hwPar2: { ...hw, dmaParity: 2 },
  noLazyPar1: { lazyClear: false, dmaParity: 1 },
  noLazyPar2: { lazyClear: false, dmaParity: 2 },
};

for (const [name, flags] of Object.entries(variants)) {
  const res: string[] = [];
  for (const off of offs) {
    const m = new Machine(romFile(), flags);
    let at = off;
    let lost = 0;
    let prev = -1;
    m.nes.beforeVblank = () => {
      m.nes.buttons = movie.pads[at + 1] ?? 0;
      at++;
    };
    while (at <= until) {
      m.frame(m.nes.buttons);
      const v = m.ram[0x7d];
      if (prev === 2 && v === 1 && !lost) lost = at - 1;
      prev = v;
    }
    res.push(`off ${off}: ${lost ? `lost ${lost}` : 'alive'} L${m.ram[0x7d]} K${m.ram[0x291]}`);
  }
  console.log(name.padEnd(10), res.join(' | '));
}
