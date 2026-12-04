/**
 * Does a run started from a cached state (states.ts) give the same game as the run played from
 * power-on? For each frame given, `run.to(f)` from the cache and from a full replay: the RAM, the
 * picture and every frame for 300 more frames (the RAM) must be the same.
 *   node --experimental-strip-types --no-warnings libs/kit/src/experiments/states-check.ts 12345 30000 …
 */
import { Run } from '../run.ts';

const frames = process.argv.slice(2).map(Number).sort((a, b) => a - b);
const full = new Run();
let bad = 0;
for (const f of frames) {
  const t0 = Date.now();
  const cached = new Run();
  cached.to(f);
  const tCached = Date.now() - t0;
  const t1 = Date.now();
  full.to(f, { replay: true });
  const tFull = Date.now() - t1;
  const same = () => cached.m.ram.every((v, i) => v === full.m.ram[i]);
  const pic = cached.m.ppu.pixels.every((v, i) => v === full.m.ppu.pixels[i]);
  let after = -1;
  for (let k = 1; k <= 300 && after < 0; k++) {
    cached.to(f + k);
    full.to(f + k, { replay: true });
    if (!same()) after = f + k;
  }
  const ok = pic && after < 0;
  if (!ok) bad++;
  console.log(`frame ${f}: ${ok ? 'same' : 'DIFFERS'} (picture ${pic ? 'same' : 'differs'}, RAM ${after < 0 ? 'same 300 frames on' : 'differs at ' + after}); from the cache ${tCached} ms, replayed ${tFull} ms`);
  full.to(f + 300, { replay: true });
}
console.log(bad ? `${bad} of ${frames.length} differ` : `all ${frames.length} the same`);
