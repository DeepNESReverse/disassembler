/**
 * How far the field's scroll is from the camera (level.ts cameraOf) on movie frames <from>..<to>,
 * every <step>: the scroll line 100 is drawn with against the camera of the frame before, as
 * take-pack.ts compares them.
 *   node --experimental-strip-types --no-warnings src/experiments/camera-lag.ts <from> <to> [step 20]
 */
import { Run } from '../run.ts';
import { area, cameraOf } from '../level.ts';

const [from, to, step = 20] = process.argv.slice(2).map(Number);
const run = new Run();
const wrap = (d: number, m: number) => ((((d % m) + m + m / 2) % m) - m / 2);
const hist = new Map<string, number>();
for (let f = from; f <= to; f += step) {
  run.to(f - 1);
  const prev = run.m.ram.slice();
  run.to(f);
  const a = area(prev[0x58]);
  const c = cameraOf(a, prev);
  const planeX = run.m.lineX[100];
  const planeY = (((run.m.lineY[100] - 100) % 480) + 480) % 480;
  const k = `dx ${wrap(planeX - c.x, 256)} dy ${wrap(planeY - c.y, 240)}`;
  hist.set(k, (hist.get(k) ?? 0) + 1);
  if (process.env.ALL) console.log(f, c.x, c.y, planeX, planeY, k);
}
console.log([...hist].sort((p, q) => q[1] - p[1]).slice(0, 12).map(([k, n]) => `${k}: ${n}`).join('\n'));
