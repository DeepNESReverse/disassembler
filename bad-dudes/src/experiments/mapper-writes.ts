/**
 * The mapper and `$2000/1/5/6` writes of each frame, here and in the FCEUX capture (its `m` lines),
 * side by side, to see which of the two did more of the frame's work before it ended (STATUS §3).
 *   node --experimental-strip-types --no-warnings src/experiments/mapper-writes.ts <from> <to>
 */
import { readCapture } from '../capture.ts';
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const theirs = new Map<number, string[]>();
for (const c of readCapture()) {
  if (c.frame > to) break;
  if (c.frame >= from) theirs.set(c.frame, c.mapper.map(([a, v]) => `${a.toString(16)}=${v.toString(16)}`));
}
const run = new Run();
run.to(from - 2);
// FCEUX's frame k runs from line 240 to line 239 here; `run.frame` turns k - 1 at line 241.
const byFrame = new Map<number, string[]>();
run.m.hooks.write = (a, v) => {
  if (a < 0x8000 && ![0x2000, 0x2001, 0x2005, 0x2006].includes(a)) return;
  const line = run.m.nes.line;
  const k = run.frame + (line === 240 ? 2 : 1);
  if (!byFrame.has(k)) byFrame.set(k, []);
  byFrame.get(k)!.push(`${a.toString(16)}=${v.toString(16)}@${line}`);
};
run.to(to + 1);
for (let f = from; f <= to; f++) {
  const ours = byFrame.get(f) ?? [];
  const t = theirs.get(f) ?? [];
  const o = ours.map((s) => s.split('@')[0]);
  let same = 0;
  while (same < t.length && same < o.length && t[same] === o[same]) same++;
  console.log(`${f}: fceux ${t.length}, here ${o.length}, the same for ${same}`);
  if (same < Math.max(t.length, o.length))
    console.log(`  here from there: ${ours.slice(Math.max(0, same - 14), same + 6).join(' ')}\n  fceux:           ${t.slice(Math.max(0, same - 14), same + 6).join(' ')}`);
}
