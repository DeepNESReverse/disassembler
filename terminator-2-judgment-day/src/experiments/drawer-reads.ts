/**
 * What the sprite drawer reads of the slots (STATUS §22): on one frame, in order, every read of the
 * slot arrays ($0400-$05FF) and every sprite X written to the page, by PC — to see which read names
 * the slot being drawn where `$0527,X` is not read (the bike level).
 *   node --experimental-strip-types --no-warnings src/experiments/drawer-reads.ts <frame>
 */
import { Run } from '../run.ts';

const f = Number(process.argv[2] ?? 9760);
const run = new Run();
run.to(f - 1);
const m = run.m;
const log: string[] = [];
let last = '';
m.hooks.read = (a) => {
  if (a >= 0x400 && a < 0x600) {
    const s = `r ${a.toString(16)} pc ${m.cpu.pc.toString(16)} x ${m.cpu.x.toString(16)}`;
    if (s !== last) log.push(s);
    last = s;
  }
};
m.hooks.write = (a, v) => {
  if (a >= 0x200 && a < 0x300 && (a & 3) === 3) {
    const s = `  sprite x ${v} pc ${m.cpu.pc.toString(16)}`;
    if (!s.includes('802a')) log.push(s);
  }
};
run.to(f);
console.log(log.join('\n'));
