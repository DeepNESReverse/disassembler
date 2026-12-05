/**
 * With the pads a frame earlier (early1): look for the hero's health cell — a cell of 1..5 that
 * changes only a few times between movie frames `a` and `b` (default 5449..8056, chapter 4's start
 * to the first lost life) and is 0 or lower just before `b`. Prints each candidate's changes. STATES=0.
 */
import { Run } from '../../libs/kit/src/run.ts';
const a = Number(process.argv[2] ?? 5449);
const b = Number(process.argv[3] ?? 8056);
const run = new Run();
run.pads.shift();
run.pads2.shift();
run.to(a);
const hist: Uint8Array[] = [];
for (let f = a; f <= b; f++) {
  run.to(f);
  hist.push(run.m.ram.slice());
}
for (let c = 0; c < 0x800; c++) {
  const ch: string[] = [];
  let ok = hist[0][c] >= 1 && hist[0][c] <= 5;
  for (let i = 1; i < hist.length && ok; i++) {
    if (hist[i][c] !== hist[i - 1][c]) ch.push(`${a + i}:${hist[i][c]}`);
    if (ch.length > 8) ok = false;
  }
  if (ok && ch.length && ch.length <= 8) console.log(`$${c.toString(16).padStart(4, '0')} start ${hist[0][c]}: ${ch.join(' ')}`);
}
