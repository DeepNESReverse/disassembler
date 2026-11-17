/**
 * The BizHawk movie on this NES (= FCEUX, STATUS §2) with its rows shifted: `+k` puts k empty
 * frames in front, `-k` drops its first k rows. For each shift, how far the game gets by frame N
 * (the frames a few seldom-changing cells change on) and a picture then in runs/shift/.
 *   node --experimental-strip-types --no-warnings src/experiments/shift-try.ts [N, 1500] [from] [to]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run, fm2Pads } from '../run.ts';

const [n = 1500, from = -8, to = 8] = process.argv.slice(2).map(Number);
mkdirSync('runs/shift', { recursive: true });
const pads = fm2Pads();
for (let k = from; k <= to; k++) {
  const run = new Run();
  const shifted = k >= 0 ? [...new Array(k).fill(0), ...pads] : pads.slice(-k);
  (run as unknown as { pads: number[] }).pads = shifted;
  const changed: string[] = [];
  const prev = run.m.ram.slice();
  for (let f = run.frame + 1; f <= n; f++) {
    run.to(f);
    for (const a of [0x2a, 0x75d, 0x75f, 0x49a]) {
      if (run.m.ram[a] !== prev[a]) {
        if (changed.length < 12) changed.push(`${f}:$${a.toString(16)}=${run.m.ram[a].toString(16)}`);
        prev[a] = run.m.ram[a];
      }
    }
  }
  writeFileSync(`runs/shift/${k}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
  console.log(`shift ${String(k).padStart(3)}: ${changed.join(' ')}`);
}
