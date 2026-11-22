/**
 * A hack set (src/hack-sets.ts) tried on the run: the game and the game with the set, from movie
 * frame `from` to `to`, side by side every `every` frames — the turtle's health and the RAM cells
 * given. Pads: the run's own, or a script `n:buttons,…` from `from` on (buttons: A 1, B 2, Select 4,
 * Start 8, Up 16, Down 32, Left 64, Right 128).
 *   node --experimental-strip-types --no-warnings src/experiments/hack-try.ts <set> <from> <to> [--every n] [--pads n:b,…] [--cells a,b,…]
 * Shown: the turtle `$67`, its health `$0077,Y` (`$80` full), the map, the slots drawn (`$0450,X` bit 1).
 */
import { gameGenie } from '../game-genie.ts';
import { SETS } from '../hack-sets.ts';
import { runNear } from '../state-cache.ts';
import type { Run } from '../run.ts';

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const [set, fromS, toS] = args;
const from = Number(fromS);
const to = Number(toS);
const every = Number(opt('--every') ?? 10);
const cells = (opt('--cells') ?? '').split(',').filter(Boolean).map((h) => parseInt(h, 16));
const script = opt('--pads');

function make(on: boolean): Run {
  const run = runNear(from);
  if (script) {
    let f = from + 1;
    for (const part of script.split(',')) {
      const [n, b] = part.split(':').map(Number);
      for (let i = 0; i < n; i++, f++) run.pads[f] = b;
    }
  }
  if (on && SETS[set].codes?.length) gameGenie(run.m, SETS[set].codes!);
  for (const [a, v] of (on ? SETS[set].ram : undefined) ?? []) run.m.pins.set(a, v);
  return run;
}

const runs = [make(false), make(true)];
const show = (r: Run) => {
  const m = r.m.ram;
  let objs = 0;
  for (let s = 1; s < 16; s++) if (m[0x450 + s] & 2 && m[0x400 + s]) objs++;
  const map = m[0x5c] ? `in-${m[0x48] + 1}-${m[0x5d]}` : `top-${m[0x5d] + 1}`;
  return `T${m[0x67]} ♥${m[0x77 + (m[0x67] & 3)].toString(16)} ${map} ${objs} obj ` + cells.map((a) => `${a.toString(16)}:${m[a].toString(16).padStart(2, '0')}`).join(' ');
};
for (let f = from; f <= to; f += every) {
  for (const r of runs) r.to(f);
  console.log(`f${f}  game: ${show(runs[0])}   |  ${set}: ${show(runs[1])}`);
}
