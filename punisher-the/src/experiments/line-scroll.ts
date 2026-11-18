/**
 * Each frame line's scroll and PPU control at a movie frame (where a split changes them).
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/experiments/line-scroll.ts <frame>
 */
import { Run } from '../run.ts';
const f = Number(process.argv[2]);
const run = Run.at(f - 1);
run.to(f);
let last = '';
for (let l = 0; l < 240; l++) {
  const k = `${run.m.lineX[l]} ${(run.m.lineY[l] - l + 480) % 480} ctrl ${run.m.lineCtrl[l].toString(16)}`;
  if (k !== last) console.log(`line ${l}: x ${k}`);
  last = k;
}
