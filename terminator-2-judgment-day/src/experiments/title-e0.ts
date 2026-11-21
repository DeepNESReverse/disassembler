// §40: the history of $E0 (and $89/$8A) over each title showing when the game is left alone — is it the title
// music's place, and does the title go when it reaches the song's end?
//   node --experimental-strip-types --no-warnings src/experiments/title-e0.ts [to]
import { Run } from '../run.ts';
import { titleOn } from '../screen/title-split.ts';

const to = Number(process.argv[2] ?? 7000);
const run = new Run(), m = run.m;
for (let f = 1012; f < Math.max(to, run.pads.length); f++) run.pads[f] = 0;
let prev = -1, start = -1;
const out: string[] = [];
for (let f = 900; f < to; f++) {
  run.to(f);
  const on = titleOn(m.ram);
  if (on && start < 0) { start = f; out.push(`-- title from ${f}: $E0 ${m.ram[0xe0]}`); }
  if (!on && start >= 0) { out.push(`-- title gone at ${f} (${f - start} frames)`); start = -1; }
  if (start >= 0 && m.ram[0xe0] !== prev) out.push(`  ${f} (+${f - start}): $E0 = ${m.ram[0xe0]}`);
  prev = m.ram[0xe0];
}
console.log(out.join('\n'));
