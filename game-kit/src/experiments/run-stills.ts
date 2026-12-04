/**
 * Pictures of the TAS on this NES, in step with FCEUX (run.ts): the frames given, and the frame
 * `--after` frames past every change of the level cell (each new stage or area, once it is drawn) —
 * what the run looks like where it goes somewhere new.
 *
 *   node --experimental-strip-types --no-warnings libs/kit/src/experiments/run-stills.ts [frame …] [--cell 0d] [--after 60] [--every n] [--show 0511,15,16] [--from F] [--to T] [--out runs/stills]
 *
 *   frame …   movie frames to save as well
 *   --cell    the cell whose changes are followed (game.json `maps.levelCell`; CELL= as before)
 *   --after   how many frames past a change the picture is taken (60; AFTER=)
 *   --every   also every n-th frame (EVERY=)
 *   --show    more cells (hex) printed beside each picture
 *   --from/--to  the stretch of the run (the whole movie; past its end by `--after`)
 *   --out     the folder the PNGs go to (runs/stills, under the game's folder)
 * From double-dragon (CELL/AFTER/EVERY; mighty-final-fight's had the area cell `$0067` fixed).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { inGame } from '../game.ts';
import { Run } from '../run.ts';
import { hex, hexList, levelCell, opt, positional } from './args.ts';

const dir = opt('out') ? resolve(opt('out')!) : inGame('runs/stills');
mkdirSync(dir, { recursive: true });
const cellS = opt('cell') ?? process.env.CELL;
const CELL = cellS ? parseInt(cellS, 16) : levelCell();
if (CELL === undefined) {
  console.error('no level cell: pass --cell <hex> or set game.json maps.levelCell');
  process.exit(1);
}
const AFTER = Number(opt('after') ?? process.env.AFTER ?? 60);
const EVERY = Number(opt('every') ?? process.env.EVERY ?? 0);
const show = hexList(opt('show'));
const run = new Run();
const movieEnd = run.pads.length - 1;
const from = Number(opt('from') ?? 0);
const to = Number(opt('to') ?? movieEnd + AFTER);
const wanted = new Set(positional().map(Number));
if (from > 0) run.to(from);
let level = -1;
const after = new Set<number>();
let saved = 0;
for (let f = run.frame + 1; f <= to; f++) {
  run.to(f);
  const l = run.m.ram[CELL];
  if (l !== level) {
    if (level >= 0) after.add(f + AFTER);
    level = l;
  }
  if (wanted.has(f) || after.has(f) || f === movieEnd || (EVERY && f % EVERY === 0)) {
    writeFileSync(`${dir}/f-${String(f).padStart(5, '0')}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
    saved++;
    console.log(`frame ${f}: $${hex(CELL, 4)} ${hex(l)}${show.map((a) => `  $${hex(a, 4)} ${hex(run.m.ram[a])}`).join('')}`);
  }
}
console.log(`${saved} pictures in ${dir}`);
