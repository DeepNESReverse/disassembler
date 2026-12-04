/**
 * Stills of the movie played with the timing moved (`timing-try.ts`), at the frames given.
 *   DMA=513 NMI=0 LEAD=0 node --experimental-strip-types --no-warnings src/experiments/timed-stills.ts <out dir> <frame> …
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { timedRun } from './timing-try.ts';

const [dir, ...frames] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const run = timedRun(
  process.env.DMA ?? '513',
  Number(process.env.NMI ?? 0),
  Number(process.env.LEAD ?? 0),
);
for (const f of frames.map(Number).sort((a, b) => a - b)) {
  run.to(f);
  writeFileSync(
    join(dir, `f${String(f).padStart(5, '0')}.png`),
    encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1),
  );
  console.log(`frame ${f} lives ${run.m.ram[0xb0]}`);
}
