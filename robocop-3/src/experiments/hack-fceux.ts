/**
 * What FCEUX did with the hacks (STATUS §12): fceux/hack/try-all.sh's captures, each against the
 * run's own (fceux/movie_capture.play.txt) — the level `$03` and the frames it changes on, the lagged
 * frames, and the cells each hack is about: the body parts `$06A0-$06A3` at their least, the fuel
 * `$0640`, the weapons `$1C`/`$1D`.
 *   node --experimental-strip-types --no-warnings src/experiments/hack-fceux.ts
 */
import { existsSync, readdirSync } from 'node:fs';
import { readCapture } from '../capture.ts';

function sum(path: string) {
  const levels: string[] = [];
  let level = -1;
  let lagged = 0;
  let lastLag = 0;
  let frames = 0;
  const least = [255, 255, 255, 255];
  const seen = { fuel: new Set<number>(), fire: new Set<number>(), missiles: new Set<number>() };
  for (const c of readCapture(path)) {
    frames = c.frame;
    if (c.lagged) {
      lagged++;
      lastLag = c.frame;
    }
    const r = c.ram;
    if (r[0x03] !== level) {
      level = r[0x03];
      levels.push(`${c.frame}:${level}`);
    }
    if (c.frame > 800) {
      for (let i = 0; i < 4; i++) least[i] = Math.min(least[i], r[0x6a0 + i]);
      seen.fuel.add(r[0x640]);
      seen.fire.add(r[0x1c]);
      seen.missiles.add(r[0x1d]);
    }
  }
  const s = (x: Set<number>) => [...x].sort((p, q) => p - q).join('/');
  return `${frames} frames, ${lagged} lagged (the last ${lastLag}); level ${levels.join(' ')}; parts at least ${least.join(' ')}; fuel ${s(seen.fuel)}; fire ${s(seen.fire)}; missiles ${s(seen.missiles)}`;
}

console.log(`the run: ${sum('fceux/movie_capture.play.txt')}`);
for (const d of readdirSync('fceux/hack', { withFileTypes: true })) {
  const p = `fceux/hack/${d.name}/movie_capture.play.txt`;
  if (d.isDirectory() && existsSync(p)) console.log(`${d.name}: ${sum(p)}`);
}
