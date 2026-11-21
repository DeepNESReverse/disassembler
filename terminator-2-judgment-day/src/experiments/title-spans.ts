// §40: every time the title shows when the game is left alone from it (pads off from 1012) — its frames, so the
// smoke can be timed from the title's first frame: is the stand the same each time?
//   node --experimental-strip-types --no-warnings src/experiments/title-spans.ts [to]
import { Run } from '../run.ts';
import { titleOn } from '../screen/title-split.ts';

const to = Number(process.argv[2] ?? 12000);
const run = new Run();
for (let f = 1012; f < Math.max(to, run.pads.length); f++) run.pads[f] = 0;
let start = -1;
const spans: string[] = [];
for (let f = 900; f < to; f++) {
  run.to(f);
  const on = titleOn(run.m.ram);
  if (on && start < 0) start = f;
  if (!on && start >= 0) { spans.push(`${start}-${f - 1} (${f - start})`); start = -1; }
}
console.log('title shown:', spans.join(', '));
