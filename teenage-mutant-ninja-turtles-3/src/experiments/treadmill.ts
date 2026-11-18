/**
 * Area 8's treadmill (the hall, Scene 6): the camera (`$0762:$0761`) stands while the field's scroll
 * runs on through the two nametables. Over movie frames <from>..<to>: the frames the camera stands
 * with the scroll moving, and the scroll's way unwrapped (mod 512): its start, its end and the
 * distance — the hall the game plays without drawing it.
 *   node --experimental-strip-types --no-warnings src/experiments/treadmill.ts [from 59000] [to 63000]
 */
import { Run } from '../run.ts';

const [from = 59000, to = 63000] = process.argv.slice(2).map(Number);
/** The line measured: 40, in the walls' band (lines 2-95; the floor below keeps the camera). */
const LINE = Number(process.env.LINE ?? 40);
const run = new Run();
run.to(from - 1);
let prevPlane = run.m.lineX[LINE];
let travelled = 0;
let start = -1;
let end = -1;
let back = 0;
let lastCam = -1;
const steps: [number, number, number][] = [];
for (let f = from; f <= to; f++) {
  run.to(f);
  const r = run.m.ram;
  const cam = r[0x761] | (r[0x762] << 8);
  const plane = run.m.lineX[LINE];
  const d = ((((plane - prevPlane) % 512) + 512 + 256) % 512) - 256;
  prevPlane = plane;
  // The scroll moves while the camera cell stays (and the camera is not catching up).
  if (cam === lastCam && d !== 0 && r[0x58] === 8) {
    if (start < 0) start = f;
    end = f;
    travelled += d;
    if (d < 0) back++;
    steps.push([f, d, travelled]);
  }
  lastCam = cam;
}
console.log(`camera standing, scroll moving: frames ${start}-${end}, ${steps.length} frames moved, ${travelled} px (${back} steps back)`);
const byD = new Map<number, number>();
for (const [, d] of steps) byD.set(d, (byD.get(d) ?? 0) + 1);
console.log(`steps: ${[...byD].sort((p, q) => q[1] - p[1]).map(([d, n]) => `${d}:${n}`).join(' ')}`);
