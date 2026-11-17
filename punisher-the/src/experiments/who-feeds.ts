/**
 * Which instructions write a RAM cell between two movie frames, with what they read just before
 * (the instruction's own loads, by address): to find the value a HUD cell is drawn from.
 *   POLL_WIN=7 VBLANK_STRADDLE=1 node --experimental-strip-types --no-warnings src/experiments/who-feeds.ts <from> <to> <cell hex> …
 */
import { Run } from '../run.ts';

const [from, to, ...cells] = process.argv.slice(2);
const want = new Set(cells.map((c) => parseInt(c, 16)));
const run = new Run();
run.to(Number(from) - 1);
const recent: string[] = [];
const seen = new Map<string, number>();
run.m.hooks.read = (a, v) => {
  if (a < 0x800) {
    recent.push(`$${a.toString(16)}=${v.toString(16)}`);
    if (recent.length > 8) recent.shift();
  }
};
run.m.hooks.write = (a, v) => {
  if (a < 0x2000 && want.has(a & 0x7ff)) {
    const k = `$${run.m.pc.toString(16)} (prg ${run.m.prgOffset(run.m.pc).toString(16)}) writes $${(a & 0x7ff).toString(16)}=${v.toString(16)} after ${recent.join(' ')}`;
    if (!seen.has(k)) console.log(`frame ${run.frame}: ${k}`);
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
};
run.to(Number(to));
