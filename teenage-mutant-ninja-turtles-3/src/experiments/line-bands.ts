/**
 * The scroll bands of a frame: each run of lines drawn with the same nametable x and y (at line 0),
 * on movie frames given.
 *   node --experimental-strip-types --no-warnings src/experiments/line-bands.ts <frame> …
 */
import { Run } from '../run.ts';
const run = new Run();
for (const f of process.argv.slice(2).map(Number)) {
  run.to(f);
  const out: string[] = [];
  let last = '';
  for (let l = 0; l < 240; l++) {
    const k = `${run.m.lineX[l]},${(run.m.lineY[l] - l + 480) % 480}`;
    if (k !== last) out.push(`line ${l}: x ${run.m.lineX[l]} y0 ${(run.m.lineY[l] - l + 480) % 480}`);
    last = k;
  }
  console.log(f, out.join(' | '));
}
