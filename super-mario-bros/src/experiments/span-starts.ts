// What the page's level spans open on (STATUS §11): for each level, the first frames it is shown
// (take-pack's state[0]), with the mode cells, PPUMASK and the backdrop, to find the black world card.
//   node --experimental-strip-types --no-warnings src/experiments/span-starts.ts [levels…]
import { Run } from '../run.ts';

const want = new Set(process.argv.slice(2).map(Number));
const run = new Run();
const m = run.m;
let level = 0;
let shownFrom = -1;
for (let f = 1; f < run.pads.length; f++) {
  run.to(f);
  const inPlay = m.ram[0x770] === 1 && m.ram[0x772] === 3;
  const n = m.ram[0x75f] * 4 + m.ram[0x75c] + 1;
  if (inPlay && n !== level) {
    level = n;
    shownFrom = f;
  }
  if (level && f - shownFrom < 200 && (!want.size || want.has(level)) && (f - shownFrom) % 10 === 0) {
    console.log(
      `level ${level} +${f - shownFrom} (frame ${f}): $0770 ${m.ram[0x770]} $0772 ${m.ram[0x772]} $0773 ${m.ram[0x773]} $0E ${m.ram[0xe]} $07A0 ${m.ram[0x7a0]} mask ${m.lineMask[120].toString(16)} $FB ${m.ram[0xfb].toString(16)} $FC ${m.ram[0xfc].toString(16)}`,
    );
  }
}
