/**
 * A hack set (src/hack-sets.ts) tried on the run: the game and the game with the set, from movie
 * frame `from` to `to`, side by side every `every` frames — the RAM cells given (hex) and Scrooge's
 * place. Pads: the run's own, or a script `n:buttons,…` from `from` on (buttons: A 1, B 2, Select 4,
 * Start 8, Up 16, Down 32, Left 64, Right 128).
 *   node --experimental-strip-types --no-warnings src/experiments/hack-try.ts <set> <from> <to> [--every n] [--pads n:b,…] [--cells a,b,…] [--poke a:v,…]
 * Shown: the HP dots (status sprites `$0342/$0346/$034A`, 0 = full), lives `$0361`, the boss's hits
 * `$B1`, Scrooge's x `$0730:$0720` and screen y `$0640`, the live slots 1-15 (`$0700` bit 7).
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
    let f = from + 1;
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
const show = (r: Run) => {
  const m = r.m.ram;
  const hp = [0x342, 0x346, 0x34a].filter((a) => m[a] === 0).length;
  let objs = 0;
  for (let s = 1; s < 16; s++) if (m[0x700 + s] & 0x80) objs++;
  return `hp ${hp} lives ${m[0x361]} boss ${m[0xb1]} obj ${objs} x ${m[0x730] * 256 + m[0x720]} y ${m[0x640]} ` + cells.map((a) => `${a.toString(16)}:${m[a].toString(16).padStart(2, '0')}`).join(' ');
};
for (let f = from; f <= to; f += every) {
  for (const r of runs) r.to(f);
  console.log(`f${f}  game: ${show(runs[0])}   |  ${set}: ${show(runs[1])}`);
}
