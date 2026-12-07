/**
 * Level 6: Pitbull is enemy slot 0 (`$0551` = type $16, spawned by the kind-$21 record in column 28).
 * Under visit.ts' walk (immortal, right held, B every other frame; --pad hex holds that pad instead,
 * --x hex keeps the hero at that x), prints every frame on which one of slot 0's cells changes
 * (`$0551 $0556 $055B $0560 $0565 $056A $056F $0574 $0579 $057E $05EC $05F1 $05F6`, stride 5 per slot),
 * the items `$0583-$0588` and the hero's place.
 *   node --experimental-strip-types --no-warnings src/experiments/end-6-pitbull.ts [--from 480] [--to 1500] [--pad 82] [--x b0] [--slot 0] [--chase 40]
 * --fire hex: the fire button of --chase (pad bits, default 02 = B), pressed half of every --fire-every frames.
 * --console hex: once the card (item 5, `$0588`) is held, walk to that x and sweep up/down.
 * --level n (default 6), --chase-from f: chase from movie frame f (the walk before).
 * --chase d: the hero walks toward Pitbull until d px from him, faces him and fires.
 */
import { intoLevel } from '../visit.ts';
import { opt } from '../../libs/kit/src/experiments/args.ts';

const from = Number(opt('from') ?? 480);
const to = Number(opt('to') ?? 1500);
const pad = opt('pad') !== undefined ? parseInt(opt('pad')!, 16) : -1;
const x = opt('x') !== undefined ? parseInt(opt('x')!, 16) : -1;
const slot = Number(opt('slot') ?? 0);
const chase = Number(opt('chase') ?? 0);
const consoleX = opt('console') !== undefined ? parseInt(opt('console')!, 16) : -1;
const fire = parseInt(opt('fire') ?? '02', 16);
const fireEvery = Number(opt('fire-every') ?? 2);
const level = Number(opt('level') ?? 6);
const chaseFrom = Number(opt('chase-from') ?? 0);
const run = intoLevel(level);
const m = run.m;
const prev = m.nes.beforeVblank!;
m.nes.beforeVblank = () => {
  prev();
  if (run.frame < 489) return;
  if (pad >= 0) m.nes.buttons = pad | (run.frame % 2 && pad & 2 ? 0 : pad & 2 ? 0 : 0);
  if (pad >= 0 && pad & 2) m.nes.buttons = (pad & ~2) | (run.frame % 2 ? 2 : 0);
  if (x >= 0) m.ram[0x5e0] = x;
  if (chase && run.frame >= chaseFrom) {
    // Toward Pitbull's x ($05EC + slot), B every other frame; up/down toward his y ($05F1 + slot).
    const px = m.ram[0x5ec + slot], py = m.ram[0x5f1 + slot], hx0 = m.ram[0x5e0], hy = m.ram[0x5e1];
    let b = run.frame % fireEvery < fireEvery / 2 ? fire : 0;
    if (Math.abs(px - hx0) > chase) b |= px > hx0 ? 0x80 : 0x40;
    else if (run.frame % 16 < 2) b |= px > hx0 ? 0x80 : 0x40; // turn to face him
    if (py + 0x20 > hy + 4) b |= 0x20; else if (py + 0x20 < hy - 4) b |= 0x10;
    if (m.ram[0x588] && consoleX >= 0) {
      // The card held: to the console (kind $2F, column 8), sweeping up and down.
      b = 0;
      const hx1 = m.ram[0x5e0];
      if (Math.abs(hx1 - consoleX) > 2) b |= consoleX > hx1 ? 0x80 : 0x40;
      b |= run.frame % 128 < 64 ? 0x10 : 0x20;
      if (run.frame % 60 === 0) console.log(`${run.frame}: to the console: hero ${hx1.toString(16)},${m.ram[0x5e1].toString(16)} col $0508=${m.ram[0x508]} $0533/4=${m.ram[0x533].toString(16)},${m.ram[0x534].toString(16)}`);
    }
    m.nes.buttons = b;
  }
};
const cells = [0x551, 0x556, 0x55b, 0x560, 0x565, 0x56a, 0x56f, 0x574, 0x579, 0x57e, 0x5ec, 0x5f1, 0x5f6];
const hx = (v: number) => v.toString(16).padStart(2, '0');
let last = '';
for (let f = from; f <= to; f++) {
  run.to(f);
  const s = `$C0=${hx(m.ram[0xc0])} ` + cells.map((c) => hx(m.ram[c + slot])).join(' ') + ' | items ' + [...m.ram.subarray(0x583, 0x589)].map(hx).join(' ');
  if (s !== last) console.log(`${f}: ${s} | hero ${hx(m.ram[0x5e0])},${hx(m.ram[0x5e1])} camera ${m.ram[0x3e2] * 256 + m.ram[0x3e1]} $B0=${hx(m.ram[0xb0])} $0507=${hx(m.ram[0x507])}`), (last = s);
  if (m.ram[0x500] && m.ram[0x500] !== level) { console.log(`${f}: $0500=${hx(m.ram[0x500])}`); break; }
}
