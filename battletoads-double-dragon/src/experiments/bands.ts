/**
 * The field's scroll bands on movie frames: runs of lines with the same nametable x, y − line and
 * page, beside the camera.
 *   node --experimental-strip-types --no-warnings src/experiments/bands.ts <frame> …
 */
import { runAt } from '../state-cache.ts';
import { camera } from '../check.ts';

for (const f of process.argv.slice(2).map(Number)) {
  const run = runAt(f);
  const cam = camera(run);
  const bands: string[] = [];
  let prev = '';
  for (let l = 0; l < 240; l++) {
    const k = `x${run.m.lineX[l]} y${run.m.lineY[l] - l} p${run.m.lineNt[l] >> 10}${run.m.lineMask[l] & 8 ? '' : ' off'}`;
    if (k !== prev) bands.push(`${l}: ${k}`);
    prev = k;
  }
  console.log(`${f} area ${cam.area} cam ${cam.x},${cam.y}: ${bands.join(' | ')}`);
}
