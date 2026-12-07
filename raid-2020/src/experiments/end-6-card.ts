/**
 * Level 6 under visit.ts' walk (immortal, right held, B every other frame): what happens to Pitbull
 * (the kind-$21 record in column 28 spawns enemy type $16, whose drop `$A3C5,$16` = $85 is item 5,
 * `$0588`) and to the items `$0583-$0588`. Prints every change of the items, of the enemy slots' types
 * `$0551-$0555` and the hero's x/y every --every frames.
 *   node --experimental-strip-types --no-warnings src/experiments/end-6-card.ts [--level 6] [--max 6000] [--every 600]
 */
import { intoLevel } from '../visit.ts';
import { opt } from '../../libs/kit/src/experiments/args.ts';

const n = Number(opt('level') ?? 6);
const max = Number(opt('max') ?? 6000);
const every = Number(opt('every') ?? 600);
const run = intoLevel(n);
const m = run.m;
const hx = (v: number) => v.toString(16).padStart(2, '0');
const dump = (a: number, k: number) => [...m.ram.subarray(a, a + k)].map(hx).join(' ');
let items = '';
let slots = '';
for (let f = 480; f <= max; f++) {
  run.to(f);
  const i = dump(0x583, 6);
  const s = dump(0x551, 5) + ' / ' + dump(0x565, 5);
  if (i !== items) console.log(`${f}: items $0583- ${i}`), (items = i);
  if (s !== slots && f % 4 === 0) console.log(`${f}: types $0551- ${s.split(' / ')[0]} timers $0565- ${s.split(' / ')[1]}`), (slots = s);
  if (f % every === 0) console.log(`${f}: hero ${hx(m.ram[0xb5])},${hx(m.ram[0xb6])} $05E0/1 ${hx(m.ram[0x5e0])},${hx(m.ram[0x5e1])} col $0508=${m.ram[0x508]} $0589=${hx(m.ram[0x589])} $0500=${hx(m.ram[0x500])}`);
  if (m.ram[0x500] && m.ram[0x500] !== n) { console.log(`${f}: $0500=${hx(m.ram[0x500])}`); break; }
}
