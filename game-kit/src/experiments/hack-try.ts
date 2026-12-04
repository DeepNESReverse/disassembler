/**
 * A hack tried on the run: the game and the game with the hack, from movie frame `from` to `to`,
 * side by side every `--every` frames — the RAM cells given. Does the code do what it says, and
 * what else does it change?
 *
 *   node --experimental-strip-types --no-warnings libs/kit/src/experiments/hack-try.ts <from> <to> [--cheat id,…] [--genie CODE,…] [--pin 000c=0a,…] [--cells 0d,0504,…] [--every 10] [--pads n:b,…]
 *
 *   from, to   movie frames (both runs get to `from` from the state cache, the hack is put on there)
 *   --cheat    cheats of the game's cheats.json by id: their `genie` codes and `ram` pins
 *   --genie    Game Genie codes (6 or 8 letters)
 *   --pin      RAM cells held at a value (hex cell=value)
 *   --cells    the cells shown (hex; default game.json `maps.levelCell` and the pinned cells)
 *   --every    frames between lines (10)
 *   --pads     instead of the TAS's pads from `from + 1` on: `n:buttons,…` (n frames of buttons;
 *              A 1, B 2, Select 4, Start 8, Up 16, Down 32, Left 64, Right 128), both runs alike
 * Made generic from the games' hack-try.ts (jackie-chan-s-action-kung-fu's is the plainest): theirs
 * took a set from the game's own src/hack-sets.ts and printed that game's HUD cells by name; here the
 * hack comes from cheats.json or the command line and the cells are arguments.
 */
import { existsSync, readFileSync } from 'node:fs';
import { inGame } from '../game.ts';
import { decode, gameGenie } from '../game-genie.ts';
import { Run } from '../run.ts';
import { hex, hexList, levelCell, need, opt, positional } from './args.ts';

const [fromS, toS] = positional();
need(fromS && toS, 'hack-try.ts <from> <to> [--cheat id,…] [--genie CODE,…] [--pin 000c=0a,…] [--cells …] [--every 10] [--pads n:b,…]');
const from = Number(fromS);
const to = Number(toS);
const every = Number(opt('every') ?? 10);
const script = opt('pads');

const genie: string[] = (opt('genie') ?? '').split(',').filter(Boolean);
const pins: [number, number][] = (opt('pin') ?? '')
  .split(',')
  .filter(Boolean)
  .map((p) => p.split('=').map((h) => parseInt(h.replace(/^\$/, ''), 16)) as [number, number]);
const ids = (opt('cheat') ?? '').split(',').filter(Boolean);
if (ids.length) {
  const file = inGame('cheats.json');
  if (!existsSync(file)) {
    console.error(`no cheats.json in the game's folder (${file})`);
    process.exit(1);
  }
  const all = JSON.parse(readFileSync(file, 'utf8')).cheats as { id: string; genie?: string[]; ram?: { address: string; value: number }[] }[];
  for (const id of ids) {
    const c = all.find((x) => x.id === id);
    if (!c) {
      console.error(`no cheat "${id}" in cheats.json (${all.map((x) => x.id).join(', ')})`);
      process.exit(1);
    }
    genie.push(...(c.genie ?? []));
    for (const r of c.ram ?? []) pins.push([parseInt(r.address.replace(/^\$/, ''), 16), r.value]);
  }
}
need(genie.length || pins.length, 'hack-try.ts <from> <to> --cheat id | --genie CODE | --pin cell=value …');
const level = levelCell();
const cells = hexList(opt('cells'));
if (!cells.length) cells.push(...(level !== undefined ? [level] : []), ...pins.map(([a]) => a).filter((a, i, l) => l.indexOf(a) === i));

function make(on: boolean): Run {
  const run = new Run();
  run.to(from);
  if (script) {
    let f = from + 1;
    for (const part of script.split(',')) {
      const [n, b] = part.split(':').map(Number);
      for (let i = 0; i < n; i++, f++) run.pads[f - 1] = b; // pads[k] is movie frame k + 1 (run.ts)
    }
  }
  if (on) {
    if (genie.length) gameGenie(run.m, genie.map(decode));
    for (const [a, v] of pins) run.m.pins.set(a, v);
  }
  return run;
}

console.log(`hack: ${[...genie, ...pins.map(([a, v]) => `$${hex(a, 4)}=${hex(v)}`)].join(' ')}`);
const runs = [make(false), make(true)];
const show = (r: Run) => cells.map((a) => `${hex(a, 4)}:${hex(r.m.ram[a])}`).join(' ');
for (let f = from; f <= to; f += every) {
  for (const r of runs) r.to(f);
  const [a, b] = runs.map(show);
  console.log(`f${f}  game: ${a}   |  hack: ${b}${a === b ? '' : '  *'}`);
}
