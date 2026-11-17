/**
 * Which PRG banks sit at $8000 and $A000 while each level plays, and the level header the game took
 * ($AD0B reads the 8-byte entry at $AD38 + Y), sampled when the column builder runs (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/experiments/level-banks.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const m = run.m;
const h = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
const seen = new Set<string>();
let header = -1;
m.hooks.exec = (pc) => {
  if (pc === 0xad0b && m.prgOffset(pc) === 0x0ed0b) header = m.cpu.y >> 3;
  if (pc !== 0xae42 || m.prgOffset(pc) !== 0x0ee42) return;
  const k = `level ${m.ram[0x2c0]} ($02C1=${h(m.ram[0x2c1], 2)}) header ${header}  $8000=prg ${h(m.prgOffset(0x8000), 5)}  $A000=prg ${h(m.prgOffset(0xa000), 5)}`;
  if (!seen.has(k)) console.log(`frame ${run.frame}: ${k}`);
  seen.add(k);
};
run.to(run.pads.length - 1);
