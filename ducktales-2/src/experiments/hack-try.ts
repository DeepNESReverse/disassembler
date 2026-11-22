/**
 * A hack set (src/hack-sets.ts) tried on the run: the game and the game with the set, from movie
 * frame `from` to `to`, side by side every `every` frames — the RAM cells given (hex) and Scrooge's
 * place. Pads: the run's own, or a script `n:buttons,…` from `from` on (buttons: A 1, B 2, Select 4,
 * Start 8, Up 16, Down 32, Left 64, Right 128). `--ahead n`: the set goes on n frames before `from`.
 *   node --experimental-strip-types --no-warnings src/experiments/hack-try.ts <set> <from> <to> [--every n] [--pads n:b,…] [--cells a,b,…] [--poke a:v,…] [--ahead n]
 * Shown: the energy `$CF` (`$10` a dot) and its most `$D0`, the lives `$CE`, the blink timer `$AF`,
 * Scrooge's x `$97:$96` and y `$9A:$99`, the level `$C8`.
 */
import { Run } from '../run.ts';
import { gameGenie } from '../game-genie.ts';
import { SETS } from '../hack-sets.ts';

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const [set, fromS, toS] = args;
const from = Number(fromS);
const to = Number(toS);
const every = Number(opt('--every') ?? 10);
const cells = (opt('--cells') ?? '').split(',').filter(Boolean).map((h) => parseInt(h, 16));
const script = opt('--pads');
const pokes = (opt('--poke') ?? '').split(',').filter(Boolean).map((p) => p.split(':').map((h) => parseInt(h, 16)));
const ahead = Number(opt('--ahead') ?? 0);

function make(on: boolean): Run {
  const run = new Run();
  if (script) {
    let f = from;
    for (const part of script.split(',')) {
      const [n, b] = part.split(':').map(Number);
      for (let i = 0; i < n; i++, f++) run.pads[f] = b;
    }
    for (; f < run.pads.length; f++) run.pads[f] = 0;
  }
  run.to(from - ahead);
  if (on) gameGenie(run.m, SETS[set].codes ?? []);
  for (const [a, v] of (on ? SETS[set].ram : undefined) ?? []) run.m.pins.set(a, v);
  return run;
}

const runs = [make(false), make(true)];
for (const r of runs) {
  r.to(from);
  for (const [a, v] of pokes) r.m.ram[a] = v;
}
const h = (v: number) => v.toString(16).padStart(2, '0');
const show = (r: Run) => {
  const m = r.m.ram;
  return `lvl ${m[0xc8]} energy ${h(m[0xcf])}/${h(m[0xd0])} lives ${m[0xce]} blink ${h(m[0xaf])} x ${m[0x97] * 256 + m[0x96]} y ${m[0x9a] * 256 + m[0x99]} ` + cells.map((a) => `${a.toString(16)}:${h(m[a])}`).join(' ');
};
for (let f = from; f <= to; f += every) {
  for (const r of runs) r.to(f);
  console.log(`f${f}  game: ${show(runs[0])}   |  ${set}: ${show(runs[1])}`);
}
