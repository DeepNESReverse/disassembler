// Pictures of the run on this NES at given movie frames (runs/stills/<frame>.png), to see that
// what plays in step with FCEUX is the game.
//   node --experimental-strip-types --no-warnings src/experiments/stills.ts 2000 28157 67117
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';
mkdirSync('runs/stills', { recursive: true });
const run = new Run();
for (const f of process.argv.slice(2).map(Number).sort((a, b) => a - b)) {
  run.to(f);
  writeFileSync(`runs/stills/${f}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 2));
  console.log(`runs/stills/${f}.png  world ${run.m.ram[0x75f] + 1}-${run.m.ram[0x75c] + 1}`);
}
