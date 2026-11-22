/**
 * The field's scroll by bands of lines on frames of the run: per frame, the camera `$B4:$B1` and the
 * runs of lines (from line 48) that share a nametable x and y − line (STATUS §11).
 *   node --experimental-strip-types --no-warnings src/experiments/line-bands.ts <from> <to> [step 50]
 */
import { Run } from '../run.ts';

const [from, to, step = 50] = process.argv.slice(2).map(Number);
const run = new Run();
for (let f = from; f <= to; f += step) {
  run.to(f);
  const m = run.m;
  const runs: string[] = [];
  let key = '';
  for (let l = 48; l < 240; l++) {
    const k = `${m.lineX[l]} ${(((m.lineY[l] - l) % 480) + 480) % 480}`;
    if (k !== key) runs.push(`${l}: x ${m.lineX[l]} y${m.lineY[l] - l >= 0 ? '+' : ''}${m.lineY[l] - l}`);
    key = k;
  }
  console.log(`${f} cam ${(m.ram[0xb4] << 8) | m.ram[0xb1]} | ${runs.join(' | ')}`);
}
