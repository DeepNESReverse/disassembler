/**
 * The hero's cells against the camera on some frames: `$83:$82` (x) and `$85:$84` (y), raw, and
 * the hero on the screen if y counts screens of 240 (as the camera does).
 *   node --experimental-strip-types --no-warnings src/experiments/hero-vs-camera.ts <frame> …
 */
import { Run } from '../../libs/kit/src/run.ts';
import { camera } from '../camera.ts';

const run = new Run();
for (const f of process.argv.slice(2).map(Number)) {
  run.to(f);
  const r = run.m.ram;
  const c = camera(run.m);
  const hx = r[0x83] * 256 + r[0x82];
  const hy = r[0x85] * 240 + r[0x84];
  console.log(f, `cam ${c.x},${c.y}`, `x ${r[0x83]}:${r[0x82]} y ${r[0x85]}:${r[0x84]}`, `on screen ${hx - c.x},${hy - c.y}`);
}
