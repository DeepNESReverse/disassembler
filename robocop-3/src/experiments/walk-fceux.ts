/**
 * The faster walk in FCEUX itself (STATUS §12): in fceux/hack/try-all.sh's captures of walkFast and
 * walkFaster against the run's own, the hero's x step (`$84:$77`) on the frames the TAS holds Right
 * or Left on the ground (`$17` 0) of a level, counted by its size — and where the run then parts.
 *   node --experimental-strip-types --no-warnings src/experiments/walk-fceux.ts [to frame]
 */
import { existsSync } from 'node:fs';
import { readCapture } from '../capture.ts';

const to = Number(process.argv[2] ?? 3600);
for (const name of ['run', ...(process.argv[3] ?? 'walkFast,walkFaster').split(',')]) {
  const path = name === 'run' ? 'fceux/movie_capture.play.txt' : `fceux/hack/${name}/movie_capture.play.txt`;
  if (!existsSync(path)) continue;
  const steps = new Map<number, number>();
  let last = -1;
  for (const c of readCapture(path)) {
    if (c.frame > to) break;
    const r = c.ram;
    const x = (r[0x84] << 8) | r[0x77];
    // The capture's pad bits are FCEUX's: Right 128 and Left 64 as here.
    if (c.frame > 800 && last >= 0 && (c.pad & 0xc0) && !r[0x17]) steps.set(x - last, (steps.get(x - last) ?? 0) + 1);
    last = x;
  }
  console.log(`${name}: x steps on the ground with Right or Left held, to frame ${to}: ${[...steps].sort((p, q) => q[1] - p[1]).slice(0, 6).map(([d, k]) => `${d} px ×${k}`).join(', ')}`);
}
