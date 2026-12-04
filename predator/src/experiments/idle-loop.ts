/**
 * What the CPU runs while it waits for the NMI: the instruction starts of a few frames of the run,
 * counted, the busiest first, with the RAM each writes. A tight loop that writes RAM there makes the
 * game's random numbers depend on the emulator's cycles.
 *   node --experimental-strip-types --no-warnings src/experiments/idle-loop.ts <frame> [frames]
 */
import { Run } from '../run.ts';

const [at, count = 3] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(at);
const hits = new Map<number, number>();
const writes = new Map<number, Set<number>>();
let pc0 = 0;
run.m.hooks.exec = (pc) => {
  pc0 = pc;
  hits.set(pc, (hits.get(pc) ?? 0) + 1);
};
run.m.hooks.write = (a) => {
  if (a >= 0x800) return;
  if (!writes.has(pc0)) writes.set(pc0, new Set());
  writes.get(pc0)!.add(a);
};
run.to(at + count);
const hex = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
for (const [pc, n] of [...hits].sort((a, b) => b[1] - a[1]).slice(0, 16)) {
  const w = writes.get(pc);
  console.log(`$${hex(pc)} ×${n}${w ? '  writes ' + [...w].map((a) => '$' + hex(a)).join(' ') : ''}`);
}
