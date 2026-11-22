/**
 * Pictures of the run in step with FCEUX (run.ts): the frames given, and every frame the area
 * cell `$00F3` changes + 300, to `runs/stills/`.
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
let level = -1;
const after = new Set<number>();
for (let f = run.frame + 1; f <= end + 120; f++) {
  run.to(f);
  const l = run.m.ram[0xf3];
  if (l !== level) {
    if (level >= 0) after.add(f + 120);
    level = l;
  }
  if (wanted.has(f) || after.has(f) || f === end || (process.env.EVERY && f % Number(process.env.EVERY) === 0)) {
    writeFileSync(`${dir}/f-${String(f).padStart(5, '0')}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
    console.log(`frame ${f}: level ${l}`);
  }
}
