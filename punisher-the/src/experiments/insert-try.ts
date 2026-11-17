/**
 * The movie with one cut in it: at row `p`, `+d` empty frames put in or `-d` rows dropped. Where the
 * shift of the whole movie (shift-try.ts) did nothing, a frame gained or lost between two of the
 * title's presses may: the title reads the pad every other frame (`$91C3`), so a press that lands
 * on the wrong one is lost. For each cut: the frames `$0182` (the title's blinking) changes on by N,
 * and a picture in runs/insert/.
 *   BASE=170:1 node --experimental-strip-types --no-warnings src/experiments/insert-try.ts <N> <p,p,…> <d,d,…>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { FM2_PUBLISHED, Run, fm2Pads } from '../run.ts';

const n = Number(process.argv[2] ?? 900);
const points = (process.argv[3] ?? '150,200,250,300').split(',').map(Number);
const deltas = (process.argv[4] ?? '-2,-1,1,2').split(',').map(Number);
const CELLS = (process.env.CELLS ?? '182').split(',').map((h) => parseInt(h, 16));
mkdirSync('runs/insert', { recursive: true });
const base = (process.env.BASE ?? '').split(',').filter(Boolean).map((c) => c.split(':').map(Number));
const cutAt = (pads: number[], p: number, d: number) =>
  d >= 0 ? [...pads.slice(0, p), ...new Array(d).fill(0), ...pads.slice(p)] : [...pads.slice(0, p), ...pads.slice(p - d)];
// Earlier cuts first (`BASE=170:1,250:1`, each at a row of the movie as cut so far).
const pads = base.reduce((ps, [p, d]) => cutAt(ps, p, d), fm2Pads(FM2_PUBLISHED));
for (const p of points) {
  for (const d of deltas) {
    const cut = cutAt(pads, p, d);
    const run = new Run();
    (run as unknown as { pads: number[] }).pads = cut;
    const changed: string[] = [];
    const prev = run.m.ram.slice();
    for (let f = run.frame + 1; f <= n; f++) {
      run.to(f);
      for (const a of CELLS) {
        if (run.m.ram[a] !== prev[a]) {
          if (changed.length < 8) changed.push(`${f}:$${a.toString(16)}=${run.m.ram[a].toString(16)}`);
          prev[a] = run.m.ram[a];
        }
      }
    }
    writeFileSync(`runs/insert/${p}${d >= 0 ? '+' : ''}${d}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
    console.log(`at ${p} ${d >= 0 ? '+' : ''}${d}: ${changed.join(' ')}`);
  }
}
