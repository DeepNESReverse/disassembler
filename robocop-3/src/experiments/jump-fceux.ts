/**
 * The jump and hit hacks in FCEUX itself (STATUS §12): the captures of fceux/hack/jump-taps.fm2,
 * fire-taps.fm2 and walkfire-taps.fm2 (src/experiments/taps-fm2.ts) with each set — the hero's
 * highest (`$91` at its least) and the frame he went over the screen's top (`$91` from below 40 to
 * over 200 in a frame), the frames paused (`$33`), and the slots killed (`$03C3,Y`, Y 1-3, set to 0
 * from more), from frame 830 (the hero standing at level 1's start).
 *   node --experimental-strip-types --no-warnings src/experiments/jump-fceux.ts
 */
import { existsSync, readdirSync } from 'node:fs';
import { readCapture } from '../capture.ts';

for (const dir of readdirSync('fceux/hack').filter((d) => /^(jump|fire|walkfire)-/.test(d)).sort()) {
  const path = `fceux/hack/${dir}/movie_capture.play.txt`;
  if (!existsSync(path)) continue;
  let top = 255;
  let over = 0;
  let last = 176;
  let paused = 0;
  let kills = 0;
  let frames = 0;
  const was = [0, 0, 0, 0];
  for (const c of readCapture(path)) {
    frames = c.frame;
    if (c.frame < 830) continue;
    const r = c.ram;
    top = Math.min(top, r[0x91]);
    if (last < 40 && r[0x91] > 200 && !over) over = c.frame;
    last = r[0x91];
    if (r[0x33]) paused++;
    for (let y = 1; y <= 3; y++) {
      if (was[y] && !r[0x3c3 + y]) kills++;
      was[y] = r[0x3c3 + y];
    }
  }
  console.log(`${dir}: ${frames} frames, highest $91 ${top}${over ? `, over the top on ${over}` : ''}, pause ${paused} frames, ${kills} killed`);
}
