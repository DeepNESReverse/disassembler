/**
 * Whose is each sound-chip write: the driver (PRG bank $28000 at $8000) is entered through its jump
 * table — `$80B0` (via `$8000`) steps the music, which skips the channels effects hold (`$047B`);
 * `$860F`, `$863A`, `$8666`, `$86BB` are the other entries. Here each write is counted under the last
 * entry the CPU went through, with the instructions that made it.
 *   node --experimental-strip-types --no-warnings src/experiments/sound-owners.ts [until]
 */
import { Run } from '../run.ts';

const until = Number(process.argv[2] ?? 36286);
const ENTRIES = new Set([0x80b0, 0x8050, 0x863a, 0x860f, 0x8666, 0x86bb, 0x801d]);
const run = new Run();
const m = run.m;
let pc = 0;
let entry = -1;
m.hooks.exec = (p) => {
  pc = p;
  if (ENTRIES.has(p) && m.prgOffset(p) === 0x20000 + p) entry = p;
};
const by = new Map<number, Map<number, number>>();
m.hooks.write = (a) => {
  if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
  if (!by.has(entry)) by.set(entry, new Map());
  const s = by.get(entry)!;
  s.set(pc, (s.get(pc) ?? 0) + 1);
};
run.to(until);
for (const [e, s] of by) {
  let all = 0;
  for (const n of s.values()) all += n;
  const pcs = [...s].sort((p, q) => p[0] - q[0]).map(([p, n]) => `${p.toString(16)}×${n}`).join(' ');
  console.log(`entry ${e < 0 ? 'none' : '$' + e.toString(16)}: ${all} writes: ${pcs}`);
}
