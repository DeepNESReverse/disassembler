/**
 * A hack set (src/hack-sets.ts) tried on the run: the game and the game with the set, from movie
 * frame `from` to `to`, side by side every `every` frames — the heart (its four tiles `$05B2-$05B8`:
 * `80 80 81 81` full, each hit turns one to `$82`/`$83`), the lives `$05E6` (`$70` + n), the gas
 * `$60:$61` (digit tiles), the stage `$31`, Darkwing's place (`$0500:$04F0`, `$0520 × 240 + $0510`),
 * the live slots, and the RAM cells given (hex). Pads: the run's own, or a script `n:buttons,…` from
 * `from` on (buttons: A 1, B 2, Select 4, Start 8, Up 16, Down 32, Left 64, Right 128).
 *   node --experimental-strip-types --no-warnings src/experiments/hack-try.ts <set> <from> <to> [--every n] [--pads n:b,…] [--cells a,b,…] [--poke a:v,…] [--late]
 * `--late`: the set goes on at `from`, so both runs stand the same there.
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
// `--late`: the set goes on at `from` (both runs the same until then), not at the power-on.
const late = args.includes('--late');
const pokes = (opt('--poke') ?? '').split(',').filter(Boolean).map((p) => p.split(':').map((h) => parseInt(h, 16)));

function make(on: boolean): Run {
  const run = new Run();
  if (script) {
    let f = from + 1;
    for (const part of script.split(',')) {
      const [n, b] = part.split(':').map(Number);
      for (let i = 0; i < n; i++, f++) run.pads[f - 1] = b;
    }
  }
  if (!late) cheat(run, on);
  return run;
}
function cheat(run: Run, on: boolean) {
  if (on && SETS[set].codes) gameGenie(run.m, SETS[set].codes!);
  for (const [a, v] of (on ? SETS[set].ram : undefined) ?? []) run.m.pins.set(a, v);
}

const runs = [make(false), make(true)];
for (const [i, r] of runs.entries()) {
  r.to(from);
  if (late) cheat(r, i === 1);
  for (const [a, v] of pokes) r.m.ram[a] = v;
}
const hx = (v: number) => v.toString(16).padStart(2, '0');
const show = (r: Run) => {
  const m = r.m.ram;
  let objs = 0;
  for (let s = 1; s < 16; s++) if (m[0x4d0 + s] & 0x80) objs++;
  const heart = [0x5b2, 0x5b4, 0x5b6, 0x5b8].map((a) => hx(m[a])).join('');
  return `♥${heart} ${(m[0x5e6] - 0x70) & 0xff}L gas ${(m[0x60] - 0x70) & 15}${(m[0x61] - 0x70) & 15} st ${m[0x31]} x ${m[0x500] * 256 + m[0x4f0]} y ${m[0x520] * 240 + m[0x510]} ${objs}obj ` + cells.map((a) => `${a.toString(16)}:${hx(m[a])}`).join(' ');
};
for (let f = from; f <= to; f += every) {
  for (const r of runs) r.to(f);
  console.log(`f${f}  game: ${show(runs[0])}   |  ${set}: ${show(runs[1])}`);
}
