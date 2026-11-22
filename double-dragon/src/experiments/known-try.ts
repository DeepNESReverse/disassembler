/**
 * The known codes (fceux/KNOWN-CODES.md, by number) tried on the run (STATUS §9): two machines play the
 * run's own pads from power-on to `from`; then one gets the code (Game Genie through its reads, a RAM
 * code held every frame) and both play the run's pads on to `to`. Every `every` frames the cells are
 * printed side by side: Billy's energy `$03B4`, the lives `$43`, the time `$0505:$0506`, the hearts
 * `$40`, the experience `$42:$41`, the mission `$3D:$3E`, Billy's x `$5A:$62`, the enemies' energy
 * `$03B5`/`$03B6`, and the cells given.
 *   node --experimental-strip-types --no-warnings src/experiments/known-try.ts <n[,n…]> <from> <to> [--every n] [--cells a,b] [--pads n:b,…]
 * `--poke a:v,…` writes cells in both at `from`. `--pads`: a script from `from` on instead of the run's pads (A 1, B 2, Select 4, Start 8, Up 16,
 * Down 32, Left 64, Right 128), the same for both.
 */
import { Run } from '../run.ts';
import { decode, gameGenie } from '../game-genie.ts';
import { KNOWN } from '../known-codes.ts';

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const nums = args[0].split(',').map(Number);
const from = Number(args[1]);
const to = Number(args[2]);
const every = Number(opt('--every') ?? 60);
const cells = (opt('--cells') ?? '').split(',').filter(Boolean).map((h) => parseInt(h, 16));
const script = opt('--pads');
/** `--poke a:v,…` (hex): written into both machines once, at `from`. */
const pokes = (opt('--poke') ?? '').split(',').filter(Boolean).map((p) => p.split(':').map((h) => parseInt(h, 16)));

const rows = nums.map((n) => KNOWN.find((k) => k.n === n)!);
const genie = rows.filter((r) => r.device === 'Game Genie').flatMap((r) => r.codes.map(decode));
const held = rows.filter((r) => r.device === 'RAM').flatMap((r) => r.codes.map((c) => c.split(':').map((h) => parseInt(h, 16))));
console.log(rows.map((r) => `#${r.n} ${r.title} (${r.author}): ${r.codes.join(' + ')}`).join('\n'));

const runs = [new Run(), new Run()];
for (const run of runs) {
  if (script) {
    let f = from + 1;
    for (const part of script.split(',')) {
      const [n, b] = part.split(':').map(Number);
      for (let i = 0; i < n; i++, f++) run.pads[f - 1] = b;
    }
  }
  run.to(from);
  for (const [a, v] of pokes) run.m.ram[a] = v;
}
if (genie.length) gameGenie(runs[1].m, genie);
const h = (v: number, w = 2) => v.toString(16).padStart(w, '0');
const show = (r: Uint8Array) =>
  `E ${h(r[0x3b4])} L ${r[0x43]} T ${h(r[0x506])}${h(r[0x505])} ♥ ${r[0x40] + 1} xp ${h(r[0x42])}${h(r[0x41])} M ${r[0x3d]}:${r[0x3e]} x ${r[0x5a] + 256 * r[0x62]} e ${h(r[0x3b5])},${h(r[0x3b6])}` +
  cells.map((c) => ` $${h(c, 4)} ${h(r[c])}`).join('');
for (let f = from; f <= to; f++) {
  for (const [i, run] of runs.entries()) {
    if (i === 1) for (const [a, v] of held) if (!Number.isNaN(v)) run.m.ram[a] = v;
    run.to(f);
  }
  if ((f - from) % every === 0 || f === to) console.log(`${f}  game: ${show(runs[0].m.ram)}  |  code: ${show(runs[1].m.ram)}`);
}
