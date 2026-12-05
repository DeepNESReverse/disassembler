/**
 * Every level record the TAS loads: the loader at $E7F5 (PRG 1E7F5) reads a record at ($02); print
 * the frame, the record's CPU address and PRG offset, and its first 32 bytes.
 *   node --experimental-strip-types --no-warnings src/experiments/level-records.ts [from] [to]
 */
import { Run } from '../../libs/kit/src/run.ts';

const from = Number(process.argv[2] ?? 0);
const to = Number(process.argv[3] ?? 22741);
const run = new Run();
run.to(from);
const m = run.m;
const hex = (v: number, n = 2) => v.toString(16).padStart(n, '0');
m.hooks.exec = (p) => {
  if (p !== 0xe7f5) return;
  const a = m.ram[2] | (m.ram[3] << 8);
  const bytes: string[] = [];
  for (let k = 0; k < 32; k++) bytes.push(hex(m.peek(a + k)));
  console.log(`frame ${run.frame + 1} rec $${hex(a, 4)} prg ${hex(m.prgOffset(a), 5)}: ${bytes.join(' ')}`);
};
run.to(to);
