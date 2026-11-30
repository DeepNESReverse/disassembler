/**
 * RAM cells over a stretch of the run: every cell that changes between two movie frames, with its
 * values in order (repeats folded), for those changing at most `max` times — to find the hearts,
 * the lives, the world and the area.
 *   node --experimental-strip-types --no-warnings src/experiments/cell-trace.ts <from> <to> [max]
 */
import { Run } from '../run.ts';

const [from, to, max = 12] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from);
const seen: number[][] = Array.from({ length: 0x800 }, (_, a) => [run.m.ram[a]]);
const at: number[][] = Array.from({ length: 0x800 }, () => [from]);
while (run.frame < to) {
  run.to(run.frame + 1);
  for (let a = 0; a < 0x800; a++) {
    const s = seen[a];
    if (s[s.length - 1] !== run.m.ram[a]) s.push(run.m.ram[a]), at[a].push(run.frame);
  }
}
for (let a = 0; a < 0x800; a++) {
  if (a >= 0x100 && a < 0x200 && (a < 0x140 || a >= 0x1c0)) continue; // the script globals $0140-$01BF, not the stack
  const s = seen[a];
  if (s.length > 1 && s.length - 1 <= max) {
    console.log(`$${a.toString(16).padStart(4, '0')} ${s.map((v, i) => `${at[a][i]}:${v.toString(16)}`).join(' ')}`);
  }
}
