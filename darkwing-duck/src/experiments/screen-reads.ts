/**
 * Which screen numbers the screen builder reads (`$EB2B LDA ($32),Y`) between two frames: per
 * distinct (stage `$36`, pointer `$32/$33`, Y) the value read and the first frame.
 *   node --experimental-strip-types --no-warnings src/experiments/screen-reads.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from);
const m = run.m;
const seen = new Map<string, number>();
m.hooks.exec = (p) => {
  if (p !== 0xeb2b) return;
  const ptr = m.ram[0x32] | (m.ram[0x33] << 8);
  const y = m.cpu.y;
  const v = m.peek(ptr + y);
  const k = `prg ${m.prgOffset(ptr + y).toString(16)} stage ${m.ram[0x36]} ptr $${ptr.toString(16)} Y $${y.toString(16)} -> $${v.toString(16)}`;
  if (!seen.has(k)) seen.set(k, run.frame + 1);
};
run.to(to);
for (const [k, f] of seen) console.log(`${f}: ${k}`);
