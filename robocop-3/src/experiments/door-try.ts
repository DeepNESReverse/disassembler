/**
 * Going in at a door the game's way: from a frame of the run, the given pad held for `hold` frames,
 * then nothing; per 10 frames `$1B` (the entry), `$03`, `$0664`, the hero's x and the counter `$41`,
 * and the last picture → runs/door-try.png.
 *   node --experimental-strip-types --no-warnings src/experiments/door-try.ts <frame> <pad> [hold 60] [after 200]
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const [frame, pad] = process.argv.slice(2, 4).map(Number);
const hold = Number(process.argv[4] ?? 60);
const after = Number(process.argv[5] ?? 200);
const run = new Run();
run.to(frame);
for (let i = 0; i < hold + after; i++) run.pads[frame + 1 + i] = i < hold ? pad : 0;
const r = run.m.ram;
let ran = 0;
const exec = run.m.hooks.exec;
run.m.hooks.exec = (p) => {
  exec?.(p);
  if (p === 0xd48b) ran++;
};
for (let i = 1; i <= hold + after; i++) {
  run.to(frame + i);
  if (i % 10 === 0)
    console.log(`+${i}: $1B ${r[0x1b]} $03 ${r[0x03]} $0664 ${r[0x664]} $41 ${r[0x41]} $00 ${r[0x00].toString(16)} hero ${(r[0x84] << 8) | r[0x77]},${r[0x91]} $D48B ×${ran}`);
}
writeFileSync('runs/door-try.png', encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 2));
