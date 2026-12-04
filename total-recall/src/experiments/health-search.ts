// Which cell is the hero's health? Walking right from movie frame `from` (walk-right.ts) the hero
// dies (the area turns to 20); the cells that only ever went down (in steps) over the walk and
// reached their lowest just before the death, with their values.
//   node --experimental-strip-types --no-warnings src/experiments/health-search.ts [from=1100]
import { BUTTON } from '../machine.ts';
import { Run } from '../run.ts';

const from = Number(process.argv[2] ?? 1100);
const run = new Run();
run.to(from);
const m = run.m;
const rams: Uint8Array[] = [];
for (let i = 0; i < 700 && m.ram[0xa6] !== 20; i++) {
  m.frame(BUTTON.right);
  rams.push(m.ram.slice());
}
const end = rams.length - 1;
for (let a = 0x10; a < 0x800; a++) {
  if (a >= 0x100 && a < 0x200) continue;
  const vals = rams.map((r) => r[a]);
  let downs = 0, ups = 0;
  for (let i = 1; i < vals.length; i++) {
    if (vals[i] < vals[i - 1]) downs++;
    if (vals[i] > vals[i - 1]) ups++;
  }
  if (downs >= 2 && downs <= 30 && ups === 0) {
    const steps = vals.filter((v, i) => i === 0 || v !== vals[i - 1]);
    console.log(`$${a.toString(16).padStart(4, '0')}: ${steps.join(' → ')} (at the death ${vals[end]})`);
  }
}
console.log(`death after ${rams.length} frames`);
