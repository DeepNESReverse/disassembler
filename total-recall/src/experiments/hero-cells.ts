// Where is the hero's x? Over area 1's frames 600-1200, the RAM pairs (lo, hi) whose 16-bit value
// minus the camera `$11:$10` stays within 16 px of the hero's sprites on screen (the leftmost OAM
// x of the sprites using his palette 0, nearest the screen's middle), on most frames; and the
// cells whose value is his feet's screen line (the lowest of those sprites' y + 16 ± 16).
//   node --experimental-strip-types --no-warnings src/experiments/hero-cells.ts [from] [to]
import { Run } from '../run.ts';

const from = Number(process.argv[2] ?? 600), to = Number(process.argv[3] ?? 1200);
const run = new Run();
const m = run.m;
const xHits = new Map<string, number>(), yHits = new Map<number, number>();
let n = 0;
for (let f = from; f <= to; f += 2) {
  run.to(f);
  const oam = (m.nes as unknown as { oam: Uint8Array }).oam;
  const cam = (m.ram[0x11] << 8) | m.ram[0x10];
  // The sprites on screen, grouped: the hero is the group of sprites nearest x 128 (he is followed).
  const xs: number[] = [], ys: number[] = [];
  for (let k = 0; k < 64; k++) {
    const y = oam[k * 4], x = oam[k * 4 + 3];
    if (y >= 0xef) continue;
    if (Math.abs(x - 112) < 64) (xs.push(x), ys.push(y));
  }
  if (!xs.length) continue;
  n++;
  const sx = Math.min(...xs), sy = Math.max(...ys) + 16;
  for (let a = 0; a < 0x800; a++) {
    if (Math.abs(m.ram[a] - sy) <= 16) yHits.set(a, (yHits.get(a) ?? 0) + 1);
    for (let b = 0; b < 0x800; b++) {
      if (b === a) continue;
      const v = m.ram[a] | (m.ram[b] << 8);
      if (v - cam >= sx - 16 && v - cam <= sx + 32) {
        const k = `${a.toString(16)}/${b.toString(16)}`;
        xHits.set(k, (xHits.get(k) ?? 0) + 1);
      }
    }
  }
}
const best = (mp: Map<string | number, number>) =>
  [...mp].filter(([, c]) => c > n * 0.9).sort((p, q) => q[1] - p[1]).slice(0, 12);
console.log(`${n} frames`);
console.log('x lo/hi:', best(xHits as Map<string | number, number>).map(([k, c]) => `${k} ${c}`).join(', '));
console.log('feet y:', best(yHits as Map<string | number, number>).map(([k, c]) => `${(k as number).toString(16)} ${c}`).join(', '));
