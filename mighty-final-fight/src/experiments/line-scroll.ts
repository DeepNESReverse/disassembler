/**
 * The PPU's x and y on each screen line of a frame of the run (machine.ts `lineX`/`lineY`), as runs of
 * lines with the same x: where the IRQ splits the screen (STATUS §4).
 *   node --experimental-strip-types --no-warnings src/experiments/line-scroll.ts <frame>
 */
import { Run } from '../run.ts';

const f = Number(process.argv[2]);
const run = new Run();
run.to(f);
const m = run.m;
let from = 0;
for (let l = 1; l <= 240; l++) {
  if (l === 240 || m.lineX[l] !== m.lineX[from] || m.lineY[l] - l !== m.lineY[from] - from) {
    console.log(`lines ${from}-${l - 1}: x ${m.lineX[from]}, y ${m.lineY[from]} at line ${from}`);
    from = l;
  }
}
console.log(`camera $2D:$FC = ${m.ram[0x2d] * 256 + m.ram[0xfc]}`);
