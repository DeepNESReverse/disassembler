/**
 * Where the hero's feet are against the ground line `$36` (STATUS §5): on frames of play, the lowest
 * line of the sprites within 24 px of the hero's screen x (`$0380:$0360` − the camera) is set beside
 * `$36` (`$03C0` is the hero's y, which climbs in a jump; `ground-cell.ts`).
 *   node --experimental-strip-types --no-warnings src/experiments/feet-fit.ts [frame …]
 */
import { Run } from '../run.ts';

const frames = process.argv.slice(2).map(Number);
const run = new Run();
const oam = (run.m.nes as unknown as { oam: Uint8Array }).oam;
const diffs = new Map<number, number>();
for (const f of frames.length ? frames : [600, 650, 700, 1000, 1500, 2000, 3000, 6000, 9000, 13500, 15000, 18000, 21000, 24500, 27000]) {
  run.to(f);
  const r = run.m.ram;
  const sx = r[0x360] + 256 * r[0x380] - (r[0x2d] * 256 + r[0xfc]);
  let low = -1;
  for (let k = 0; k < 64; k++) {
    const y = oam[4 * k], x = oam[4 * k + 3];
    if (y >= 0xef) continue;
    if (Math.abs(x + 4 - sx) <= 24 && Math.abs(y - r[0x36]) < 40) low = Math.max(low, y + 1 + 8);
  }
  const d = low - r[0x36];
  diffs.set(d, (diffs.get(d) ?? 0) + 1);
  console.log(`frame ${f}: hero screen x ${sx}, $03C0 ${r[0x3c0]}, $36 ${r[0x36]}, lowest sprite line + 1 ${low} (${d >= 0 ? '+' : ''}${d})`);
}
console.log([...diffs].map(([d, n]) => `${d}: ${n}`).join(', '));
