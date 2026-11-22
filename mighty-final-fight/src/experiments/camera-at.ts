/**
 * The camera camera.ts reads off a frame (the field band, its x and y) and how much of the field is
 * the decoded map there (seen.ts `matching`), with the per-line scroll and mask every 8 lines.
 *   node --experimental-strip-types --no-warnings src/experiments/camera-at.ts <frame> …
 */
import { Run } from '../run.ts';
import { cameraOf } from '../camera.ts';
import { matching } from '../seen.ts';
import { areaMap } from '../level.ts';

const run = new Run();
for (const f of process.argv.slice(2).map(Number)) {
  run.to(f);
  const m = run.m;
  const c = cameraOf(m);
  const a = areaMap(m.ram[0xf3], m.ram[0x35]);
  console.log(`frame ${f}: area ${m.ram[0xf3]} camera ${c.x},${c.y} field ${c.top}-${c.bottom} matching ${matching(m, a, c).toFixed(2)}`);
  const lines: string[] = [];
  for (let l = 0; l < 240; l += 8) lines.push(`${l}:${m.lineX[l]},${m.lineY[l]}/${m.lineMask[l].toString(16)}`);
  console.log('  ' + lines.join(' '));
}
