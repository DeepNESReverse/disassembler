/**
 * A hack set (src/hack-sets.ts) tried on the run: the game and the game with the set, from movie
 * frame `from` to `to`, side by side every `every` frames — the turtle's health and the RAM cells
 * given (the cells in hex). Pads: the run's own, or a script `n:buttons,…` from `from` on (buttons: A 1, B 2, Select 4,
 * Start 8, Up 16, Down 32, Left 64, Right 128).
 *   node --experimental-strip-types --no-warnings src/experiments/hack-try.ts <set> <from> <to> [--every n] [--pads n:b,…] [--cells a,b,…]
 * Shown: lives `$5C`, life `$0702` (0-6), the special move `$0706` and its uses `$0705`, the red orbs
 * `$0704`, continues `$0701`, the area `$C5`, the boss's life `$39`, Jackie's place (camera `$7A:$5F`
 * + `$0610`, `$0620`) and his state `$0600`.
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
  return `lives ${m[0x5c]} life ${m[0x702]} special ${m[0x706]}×${m[0x705]} orbs ${m[0x704]} cont ${m[0x701]} area ${m[0xc5].toString(16)} boss ${m[0x39]} x ${((m[0x7a] << 24) >> 16) + m[0x5f] + m[0x610]} y ${m[0x620]} st ${m[0x600].toString(16)} ` +
    cells.map((a) => `${a.toString(16)}:${m[a].toString(16).padStart(2, '0')}`).join(' ');
};
for (let f = from; f <= to; f += every) {
  for (const r of runs) r.to(f);
  console.log(`f${f}  game: ${show(runs[0])}   |  ${set}: ${show(runs[1])}`);
}
