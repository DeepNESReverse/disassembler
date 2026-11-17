/**
 * Where the hero's sprites lie against his cells (take-pack.ts's path): on the frames given, the
 * sprites within 40 px of his screen x `$15` and from his `$91` down 50 lines, their span in x from
 * `$15` and in y from `$91`.
 *   node --experimental-strip-types --no-warnings src/experiments/hero-box.ts [frame …]
 */
import { Run } from '../run.ts';

const frames = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [1500, 2000, 4100, 4600, 5000, 9000, 13000];
const run = new Run();
const oam = (run.m.nes as unknown as { oam: Uint8Array }).oam;
for (const f of frames) {
  run.to(f);
  const r = run.m.ram;
  const sx = r[0x15];
  const sy = r[0x91];
  const xs: number[] = [];
  const ys: number[] = [];
  for (let k = 0; k < 64; k++) {
    const y = oam[k * 4];
    const x = oam[k * 4 + 3];
    if (y >= sy - 2 && y < sy + 50 && x >= sx - 40 && x <= sx + 40) xs.push(x), ys.push(y);
  }
  console.log(`frame ${f}: $15 ${sx} $91 ${sy}: x ${Math.min(...xs) - sx}…${Math.max(...xs) + 8 - sx}, y ${Math.min(...ys) - sy}…${Math.max(...ys) + 8 - sy}`);
}
