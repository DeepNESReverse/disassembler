/**
 * One press tried from a frame of a movie: `MOVIE=` played to `at`, then `buttons` (A=1 B=2 …) held
 * for one frame and nothing for N more; the enemies (slots 2-13) and the cells that changed, with a
 * picture every 10 frames in runs/press/.
 *   MOVIE=… GENIE=XTKZVOXK node --experimental-strip-types --no-warnings src/experiments/press-try.ts <at> <buttons> [N]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const [at, buttons, n = 60] = process.argv.slice(2).map(Number);
mkdirSync('runs/press', { recursive: true });
const run = new Run();
run.to(at);
const m = run.m;
m.nes.beforeVblank = undefined;
const before = m.ram.slice();
const alive = () => [...Array(12).keys()].map((i) => i + 2).filter((s) => m.ram[0x37b + s] !== 0xff);
console.log(`before: enemies in slots ${alive().join(' ')}`);
for (let i = 0; i <= n; i++) {
  m.frame(i === 0 ? buttons : 0);
  if (i % 10 === 0) writeFileSync(`runs/press/${i}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
}
console.log(`after ${n}: enemies in slots ${alive().join(' ')}`);
const ch: string[] = [];
for (let a = 0x300; a < 0x380; a++) if (m.ram[a] !== before[a]) ch.push(`$${a.toString(16)} ${before[a].toString(16)}→${m.ram[a].toString(16)}`);
console.log(ch.join('  '));
