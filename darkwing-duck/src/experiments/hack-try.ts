/**
 * A hack set (src/hack-sets.ts) tried on the run: the game and the game with the set, from movie
 * frame `from` to `to`, side by side every `every` frames — Chip's hearts `$03D4`, lives `$A7`, the
 * live slots, his place (the camera + slot 0's place on the screen, STATUS §6), and the RAM cells
 * given (hex). Pads: the run's own, or a script `n:buttons,…` from `from` on (buttons: A 1, B 2,
 * Select 4, Start 8, Up 16, Down 32, Left 64, Right 128).
 *   node --experimental-strip-types --no-warnings src/experiments/hack-try.ts <set> <from> <to> [--every n] [--pads n:b,…] [--cells a,b,…] [--stage n] [--poke a:v,…]
 * `--stage n`: start stage n (0-8) from the title (src/experiments/stage-start.ts) instead of the
 * run's; `from`/`to` count from the power-on as always. `--poke a:v,…` (hex): RAM written once at
 * `from` (e.g. one heart left: `3d4:1`).
 */
import { Run } from '../run.ts';
import { gameGenie } from '../game-genie.ts';
import { SETS } from '../hack-sets.ts';
import { startStage } from './stage-start.ts';
import { ramCamera } from '../camera.ts';

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const [set, fromS, toS] = args;
const from = Number(fromS);
const to = Number(toS);
const every = Number(opt('--every') ?? 10);
const cells = (opt('--cells') ?? '').split(',').filter(Boolean).map((h) => parseInt(h, 16));
const stage = opt('--stage');
const script = opt('--pads');
const pokes = (opt('--poke') ?? '').split(',').filter(Boolean).map((p) => p.split(':').map((h) => parseInt(h, 16)));

function make(on: boolean): Run {
  const run = stage !== undefined ? startStage(Number(stage), false).run : new Run();
  if (script) {
    let f = from + 1;
    for (const part of script.split(',')) {
      const [n, b] = part.split(':').map(Number);
      for (let i = 0; i < n; i++, f++) run.pads[f - 1] = b;
    }
  }
  if (on && SETS[set].codes) gameGenie(run.m, SETS[set].codes!);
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
  const cam = ramCamera(m);
  const x = cam.x + ((((m[0x320] << 8) | m[0x314]) << 16) >> 16);
  const y = cam.y + ((((m[0x308] << 8) | m[0x2fc]) << 16) >> 16);
  let objs = 0;
  for (let s = 1; s < 12; s++) if (m[0x2f0 + s] & 0x0f) objs++;
  return `${m[0x3d4]}♥ ${m[0xa7]} lives $40 ${m[0x40]} ${objs} obj x ${x} y ${y} ` + cells.map((a) => `${a.toString(16)}:${m[a].toString(16).padStart(2, '0')}`).join(' ');
};
for (let f = from; f <= to; f += every) {
  for (const r of runs) r.to(f);
  console.log(`f${f}  game: ${show(runs[0])}   |  ${set}: ${show(runs[1])}`);
}
