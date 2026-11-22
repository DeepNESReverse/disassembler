/**
 * A hack set (src/hack-sets.ts) tried on the run: the game and the game with the set, from movie
 * frame `from` to `to`, side by side every `every` frames — the RAM cells given (hex) and Chip's
 * place. Pads: the run's own, or a script `n:buttons,…` from `from` on (buttons: A 1, B 2, Select 4,
 * Start 8, Up 16, Down 32, Left 64, Right 128).
 *   node --experimental-strip-types --no-warnings src/experiments/hack-try.ts <set> <from> <to> [--every n] [--pads n:b,…] [--cells a,b,…] [--zone z]
 * `--zone z`: start zone z from the title (src/experiments/zone-start.ts) instead of the run's zones;
 * `from`/`to` count from the power-on as always.
 * `--poke a:v,…` (hex): RAM written once at `from` (e.g. hearts taken away: `20c:f8,210:f8`).
 * `obj`: the live slots 6-15 (`$04D0` bit 7, STATUS §7).
 * Hearts: the page's `$0208/$020C/$0210` at `$18` (shown) or `$F8` (lost), STATUS §10.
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
const zone = opt('--zone');
const script = opt('--pads');
const pokes = (opt('--poke') ?? '').split(',').filter(Boolean).map((p) => p.split(':').map((h) => parseInt(h, 16)));

function make(on: boolean): Run {
  const run = new Run();
  const codes = [...(zone !== undefined ? [{ address: 0xc60b, value: Number(zone), compare: 0 }] : []), ...(on ? SETS[set].codes ?? [] : [])];
  if (zone !== undefined) for (let f = 85; f < run.pads.length; f++) run.pads[f] = 0;
  if (script) {
    let f = from + 1;
    for (const part of script.split(',')) {
      const [n, b] = part.split(':').map(Number);
      for (let i = 0; i < n; i++, f++) run.pads[f] = b;
    }
  }
  run.to(Math.min(from, 84));
  if (codes.length) gameGenie(run.m, codes);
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
  const hearts = [0x208, 0x20c, 0x210].filter((a) => m[a] === 0x18).length;
  const x = (m[0x500] << 8) | m[0x4f0];
  const y = m[0x520] * 240 + m[0x510];
  let objs = 0;
  for (let s = 6; s < 16; s++) if (m[0x4d0 + s] & 0x80) objs++;
  return `${hearts}♥ ${objs} obj x ${x} y ${y} ` + cells.map((a) => `${a.toString(16)}:${m[a].toString(16).padStart(2, '0')}`).join(' ');
};
for (let f = from; f <= to; f += every) {
  for (const r of runs) r.to(f);
  console.log(`f${f}  game: ${show(runs[0])}   |  ${set}: ${show(runs[1])}`);
}
