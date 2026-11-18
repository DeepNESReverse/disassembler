/**
 * Pads tried in a boss's close fight (the Punisher's type 3-5, STATUS §11): from one state of the
 * movie, each pattern held for N frames; per pattern, the boss's damage `$06E5` gained and the
 * Punisher's health `$0312` lost (with the codes it does not fall, so the code's hold is read too).
 * A pattern: `name=buttons/period` list, e.g. `a2=A/2,b8=B/8,ab=A+B/2,dn=down+A/2`.
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/experiments/melee-try.ts <at> <N> <patterns>
 */
import { BUTTON } from '../machine.ts';
import { loadState, saveState } from '../machine.ts';
import { Run } from '../run.ts';

const [at, n] = process.argv.slice(2, 4).map(Number);
const patterns = (process.argv[4] ?? 'none=/1,a2=A/2,a4=A/4,a8=A/8,b2=B/2,b8=B/8,ab2=A+B/2,da2=down+A/2,ua2=up+A/2,la2=left+A/2,ra2=right+A/2').split(',').map((p) => {
  const [name, spec] = p.split('=');
  const [keys, period] = spec.split('/');
  const bits = keys ? keys.split('+').reduce((b, k) => b | BUTTON[(k.length === 1 ? k.toUpperCase() : k) as keyof typeof BUTTON], 0) : 0;
  return { name, bits, period: Number(period) };
});
const run = Run.at(at);
const m = run.m;
const start = saveState(m);
for (const p of patterns) {
  loadState(m, start);
  let f = 0;
  m.nes.beforeVblank = () => {
    m.nes.buttons = f % p.period === 0 ? p.bits : 0;
  };
  const d0 = m.ram[0x6e5];
  const types = new Set<number>();
  for (; f < n; f++) {
    m.frame(m.nes.buttons);
    types.add(m.ram[0x579]);
  }
  console.log(`${p.name.padEnd(5)} damage +${m.ram[0x6e5] - d0}  boss type ${m.ram[0x57b].toString(16)} script ${m.ram[0x53f]}  Punisher types ${[...types].join(',')}`);
}
