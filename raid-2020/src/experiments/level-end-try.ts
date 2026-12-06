/**
 * What ends level 1? visit.ts's walker (right held, B every other frame, the hero kept alive) takes
 * the hero to where the scroll stops (the BOAT SHOP, movie frame <at>); from there each pad is held
 * for <n> frames from the same state: does the scene cell $0500 get a value (a level end writes the
 * next scene, $D72C/$FD36), and what are the next-scene cells $0589/$05A9/$05AA and the hero's x/y?
 *   level-end-try.ts [at 1700] [n 600] [pads up,down,a,b,up+right,a+right,right] [--level n]
 * (with --level, the same from where level n's walk stops)
 */
import { opt, positional } from '../../libs/kit/src/experiments/args.ts';
import { saveState, loadState } from '../../libs/kit/src/machine.ts';
import { intoLevel } from '../visit.ts';
import { buttonsOf } from './pad.ts';

const pos = positional();
const [at, n] = [Number(pos[0] ?? 1700), Number(pos[1] ?? 600)];
const pads = (pos[2] ?? 'up,down,a,b,up+right,a+right,right').split(',');
const level = Number(opt('level') ?? 1);
const run = intoLevel(level);
const m = run.m;
run.to(at);
const s = saveState(m);
const frame0 = run.frame;
const prev = m.nes.beforeVblank!;
let hold = 0;
m.nes.beforeVblank = () => { prev(); m.nes.buttons = hold; };
const h = (c: number) => m.ram[c].toString(16);
for (const p of pads) {
  loadState(m, s);
  run.frame = frame0;
  hold = buttonsOf(p);
  let seen = '';
  for (let f = at + 1; f <= at + n && !seen; f++) {
    run.to(f);
    if (m.ram[0x500]) seen = `$0500=${h(0x500)} on ${f}`;
  }
  console.log(`${p}: ${seen || 'no scene change'}; camera ${m.ram[0x3e2] * 256 + m.ram[0x3fc]} x ${h(0xb5)} y ${h(0xb6)} $0589=${h(0x589)} $05A9=${h(0x5a9)} $05AA=${h(0x5aa)} $0532=${h(0x532)}`);
}
