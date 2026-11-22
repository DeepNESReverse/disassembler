/**
 * Pictures of the run in step with FCEUX (run.ts): the frames given, and every frame the cell
 * `CELL` (hex, default the game's state `$40`) changes + `AFTER` (default 60), to `runs/stills/`.
 * `EVERY=n` adds every n-th frame.
 *   node --experimental-strip-types --no-warnings src/experiments/run-stills.ts [frame …]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const dir = 'runs/stills';
mkdirSync(dir, { recursive: true });
const run = new Run();
const end = run.pads.length - 1;
const wanted = new Set(process.argv.slice(2).map(Number));
const CELL = parseInt(process.env.CELL ?? '40', 16);
const AFTER = Number(process.env.AFTER ?? 60);
const EVERY = Number(process.env.EVERY ?? 0);
let level = -1;
const after = new Set<number>();
for (let f = run.frame + 1; f <= end + 300; f++) {
  run.to(f);
  const l = run.m.ram[CELL];
  if (l !== level) {
    if (level >= 0) after.add(f + AFTER);
    level = l;
  }
  if (wanted.has(f) || after.has(f) || f === end || (EVERY && f % EVERY === 0)) {
    writeFileSync(`${dir}/f-${String(f).padStart(5, '0')}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
    console.log(`frame ${f}: cell ${l.toString(16)}  $14 ${run.m.ram[0x14].toString(16)} $19 ${run.m.ram[0x19].toString(16)} $b2 ${run.m.ram[0xb2].toString(16)} $b6 ${run.m.ram[0xb6].toString(16)}`);
  }
}
