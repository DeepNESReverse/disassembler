/**
 * The scroll each visible line was drawn with at a movie frame of the run: the nametable plane x
 * (0-511) and y (0-479), PPUCTRL and PPUMASK, folded where they stay the same — where the status bar
 * ends and where the playfield's rows sit.
 *   node --experimental-strip-types --no-warnings src/experiments/line-scroll.ts <frame>
 */
import { Run } from '../run.ts';

const run = new Run();
run.to(Number(process.argv[2] ?? 700));
const m = run.m;
let from = 0;
const desc = (l: number) => `x ${m.lineX[l]} ctrl ${m.lineCtrl[l].toString(16)} mask ${m.lineMask[l].toString(16)}`;
for (let l = 1; l <= 240; l++) {
  if (l === 240 || desc(l) !== desc(from) || m.lineY[l] !== m.lineY[l - 1] + 1) {
    console.log(`lines ${from}-${l - 1}: ${desc(from)}, y ${m.lineY[from]}-${m.lineY[l - 1]}`);
    from = l;
  }
}
console.log(`camera $03EF:$03EE = ${m.ram[0x3ef] * 256 + m.ram[0x3ee]}`);
