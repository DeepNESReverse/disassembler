/**
 * The PPU register writes ($2000-$2006) of a movie frame with their line and dot and the PC.
 *   node --experimental-strip-types --no-warnings src/experiments/ppu-writes.ts <frame> [line from] [line to]
 */
import { runAt } from '../state-cache.ts';

const [f, lo = 0, hi = 261] = process.argv.slice(2).map(Number);
const run = runAt(f - 1);
let pc = 0;
const exec = run.m.hooks.exec;
run.m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const LINE = 341 / 3;
run.m.hooks.write = (a, v) => {
  if (a < 0x2000 || a > 0x2006) return;
  const c = run.m.cpu.cycles - run.m.nes.frame * 29780.5;
  const line = Math.floor(c / LINE);
  if (line < lo || line > hi) return;
  console.log(`$${pc.toString(16)} line ${line} dot ${((c - line * LINE) * 3).toFixed(1)}: $${a.toString(16)} = ${v.toString(16)}`);
};
run.to(f);
