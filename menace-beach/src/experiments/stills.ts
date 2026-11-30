/**
 * Stills of the run (`Run`, in step with FCEUX's capture to where sync.ts says) at the movie frames
 * given, and a contact sheet of them: where the TAS is.
 *   node --experimental-strip-types --no-warnings src/experiments/stills.ts <out dir> <frame> …
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const [dir, ...frames] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const run = new Run();
for (const f of frames.map(Number).sort((a, b) => a - b)) {
  run.to(f);
  writeFileSync(join(dir, `f${String(f).padStart(5, '0')}.png`), encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
  console.log(`frame ${f}: lives $0176=${run.m.ram[0x176]}`);
}
