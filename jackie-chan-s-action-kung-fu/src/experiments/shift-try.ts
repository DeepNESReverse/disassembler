/**
 * The converted BizHawk movie on this NES (= FCEUX, STATUS §3) with its rows shifted: `+k` puts k
 * empty frames in front, `-k` drops its first k rows. For each shift, the frames the game's state
 * `$40` changes on up to frame N (7 = GAME OVER), and a picture then in runs/shift/.
 *   node --experimental-strip-types --no-warnings src/experiments/shift-try.ts [N, 20000] [from] [to]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run, fm2Pads } from '../run.ts';

const [n = 20000, from = -3, to = 3] = process.argv.slice(2).map(Number);
mkdirSync('runs/shift', { recursive: true });
const pads = fm2Pads();
for (let k = from; k <= to; k++) {
  const run = new Run();
  const shifted = k >= 0 ? [...new Array(k).fill(0), ...pads] : pads.slice(-k);
  (run as unknown as { pads: number[] }).pads = shifted;
  const changed: string[] = [];
  let prev = -1;
  for (let f = run.frame + 1; f <= n; f++) {
    run.to(f);
    const s = run.m.ram[0x40];
    if (s !== prev) {
      changed.push(`${f}:${s.toString(16)}`);
      prev = s;
    }
  }
  writeFileSync(`runs/shift/${k}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
  console.log(`shift ${String(k).padStart(3)}: ${changed.join(' ')}`);
}
