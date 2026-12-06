/**
 * Lives, health, level: into level 1 by our pad script, then right held (and --fire: B every other
 * frame) from movie frame 490 to <to>; the cells that change between 1 and <max> times, with each
 * change (frame:value).
 *   walk-rare.ts [to 3000] [max 8] [--fire] [--pins 3f0=5,…]
 */
import { Run } from '../../libs/kit/src/run.ts';
import { flag, opt, positional } from '../../libs/kit/src/experiments/args.ts';

const pos = positional();
const [to, max] = [Number(pos[0] ?? 3000), Number(pos[1] ?? 8)];
const run = new Run();
const m = run.m;
run.to(489);
for (const p of (opt('pins') ?? '').split(',').filter(Boolean)) { const [c, v] = p.split('=').map((x) => parseInt(x, 16)); m.pins.set(c, v); }
const prev = m.nes.beforeVblank!;
m.nes.beforeVblank = () => { prev(); m.nes.buttons = 0x80 | (flag('fire') && run.frame % 2 ? 0x02 : 0); };
let last = m.ram.slice();
const changes: string[][] = Array.from({ length: 0x800 }, () => []);
for (let f = 490; f <= to; f++) {
  run.to(f);
  for (let c = 0; c < 0x800; c++) if (m.ram[c] !== last[c]) changes[c].push(`${f}:${m.ram[c].toString(16)}`);
  last = m.ram.slice();
}
for (let c = 0; c < 0x800; c++) {
  const ch = changes[c];
  if (ch.length >= 1 && ch.length <= max) console.log(`$${c.toString(16).padStart(4, '0')}: ${ch.join(' ')}`);
}
