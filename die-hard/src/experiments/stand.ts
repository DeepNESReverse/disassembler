/**
 * John left standing: from a frame of the run, `n` frames with the pads let go (or with the given
 * pad held), the changes of the cells watched printed as they happen, a picture at the end. With
 * Genie codes / held RAM cells given, the same with them on.
 *   node --experimental-strip-types --no-warnings src/experiments/stand.ts <from> <n> [pad] [GG=… RAM=aaaa:vv,…]
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';
import { decode, gameGenie } from '../game-genie.ts';

const [from, n, pad = '0'] = process.argv.slice(2).map(Number);
const WATCH = (process.env.WATCH ?? 'ac,a5,a8,0798,65,ab,af,b0').split(',').map((h) => parseInt(h, 16));
const run = new Run();
run.to(from);
const gg = (process.env.GG ?? '').split(/[\s,]+/).filter(Boolean).map(decode);
if (gg.length) gameGenie(run.m, gg);
const held = (process.env.RAM ?? '').split(',').filter(Boolean).map((c) => c.split(':').map((h) => parseInt(h, 16)));
for (let f = from + 1; f <= from + n; f++) run.pads[f - 1] = pad;
// `WHO=ac,…`: every write to those cells, with the instruction that made it and its bank.
const who = new Set((process.env.WHO ?? '').split(',').filter(Boolean).map((h) => parseInt(h, 16)));
if (who.size) {
  let pc = 0;
  run.m.hooks.exec = (p) => (pc = p);
  run.m.hooks.write = (a, v) => {
    if (who.has(a)) console.log(`  write $${a.toString(16)}=${v} at $${pc.toString(16)} (prg ${run.m.prgOffset?.(pc)?.toString(16) ?? '?'})`);
  };
}
const last = WATCH.map((a) => run.m.ram[a]);
console.log(`from ${from}: ${WATCH.map((a, i) => `$${a.toString(16)}=${last[i]}`).join(' ')}`);
for (let f = from + 1; f <= from + n; f++) {
  for (const [a, v] of held) run.m.ram[a] = v;
  run.to(f);
  const ch: string[] = [];
  WATCH.forEach((a, i) => {
    if (run.m.ram[a] !== last[i]) ch.push(`$${a.toString(16)} ${last[i]}→${run.m.ram[a]}`), (last[i] = run.m.ram[a]);
  });
  if (ch.length) console.log(`frame ${f}: ${ch.join('  ')}`);
}
mkdirSync('runs/stand', { recursive: true });
const out = `runs/stand/${from}-${n}${gg.length || held.length ? '-cheat' : ''}.png`;
writeFileSync(out, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
console.log(out);
