/**
 * Level 5's exit door (scene 5, the kind-`$0F` records in columns 87-88, `0F 93 86 24`, handler `$E516`):
 * Up held with the hero's feet row (`$05E1` >> 3) within one of `$05A8 & $1F` = 19 (`$E5C9`) writes
 * `$0589` = `$05A9` = `$86` (briefing 6) and, since `$05AA` = `$24` is positive, demands item
 * `$0583 + ($24 & $0F)` = `$0587` ≥ `$24 >> 4` = 2 (`$E52E-$E545`, taking them off); with fewer it
 * returns before the end script `$D7B7` (`$E583`) starts, so no scene follows.
 * From the state where visit.ts' left walk first reaches column 87 (`$0508`), for each `$0587` value
 * (--items, default 0,1,2) the hero is held at x (--x hex) with Down then Up, and any `$0500` is printed.
 *   node --experimental-strip-types --no-warnings src/experiments/end-5-door.ts [--items 0,1,2] [--hold 240]
 */
import { saveState, loadState } from '../../libs/kit/src/machine.ts';
import { intoLevel } from '../visit.ts';
import { opt } from '../../libs/kit/src/experiments/args.ts';

const items = (opt('items') ?? '0,1,2').split(',').map(Number);
const hold = Number(opt('hold') ?? 240);
const run = intoLevel(5, { fire: false });
const m = run.m;
let f = 480;
while (m.ram[0x508] !== 87 && f < 3000) run.to(++f);
console.log(`column 87 on frame ${f}: hero ${m.ram[0x5e0].toString(16)},${m.ram[0x5e1].toString(16)} camera ${m.ram[0x3e2] * 256 + m.ram[0x3e1]}`);
const s = saveState(m);
const prev = m.nes.beforeVblank!;
let pad = 0;
m.nes.beforeVblank = () => { prev(); m.nes.buttons = pad; };
for (const n of items) {
  loadState(m, s);
  run.frame = f;
  m.ram[0x587] = n;
  let got = '';
  for (let k = 1; k <= hold && !got; k++) {
    pad = k < 40 ? 0x20 : 0x10; // down to the floor's front, then up through the door's rows
    run.to(f + k);
    if (m.ram[0x500] && m.ram[0x500] !== 5) got = `$0500=${m.ram[0x500].toString(16)} on frame +${k}`;
  }
  console.log(`$0587=${n}: ${got || 'no scene'}; $0589=${m.ram[0x589].toString(16)} $0587 now ${m.ram[0x587]} hero ${m.ram[0x5e0].toString(16)},${m.ram[0x5e1].toString(16)} col ${m.ram[0x508]}`);
}
