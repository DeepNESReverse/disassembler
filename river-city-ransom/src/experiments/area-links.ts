/**
 * Where the run leaves an area and where it comes into the next (STATUS §11, the 3D city): on every
 * change of the area `$42`, Ryan's x (`$83:$8C`) and depth (`$9E`) on the last frame of the old area and
 * on the first frame of the new one that has him in play, with the camera `$DC:$DD`.
 *   node --experimental-strip-types --no-warnings src/experiments/area-links.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const end = run.pads.length - 1;
const h = (v: number) => v.toString(16).padStart(2, '0');
let area = -1;
let last = { f: 0, x: 0, y: 0, cam: 0 };
let waiting: { from: number; at: typeof last; to: number; f: number } | null = null;
for (let f = 461; f <= end; f++) {
  run.to(f);
  const r = run.m.ram;
  const now = { f, x: r[0x83] | (r[0x8c] << 8), y: r[0x9e], cam: r[0xdc] | (r[0xdd] << 8) };
  if (r[0x42] !== area) {
    if (area >= 0 && r[0x42] < 0x23) waiting = { from: area, at: last, to: r[0x42], f };
    area = r[0x42];
  }
  // The first frame in the new area whose camera and Ryan have settled (20 frames in).
  if (waiting && f === waiting.f + 20) {
    const w = waiting;
    console.log(`${h(w.from)} → ${h(w.to)} frame ${w.f}: left at x ${w.at.x} depth ${w.at.y} (camera ${w.at.cam}); came in at x ${now.x} depth ${now.y} (camera ${now.cam})`);
    waiting = null;
  }
  if (area < 0x23) last = now;
}
