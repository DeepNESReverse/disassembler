/**
 * Probe: which instructions read the slots' kind byte `$0600-$060F` over a stretch of the run, with
 * the slot and the PRG offset — to find the object loop and its handler dispatch.
 *   node --experimental-strip-types --no-warnings src/experiments/kind-readers.ts <from> <to> [lo hex] [hi hex]
 */
import { Run } from '../../libs/kit/src/run.ts';
const [from, to] = process.argv.slice(2, 4).map(Number);
const lo = parseInt(process.argv[4] ?? '600', 16), hi = parseInt(process.argv[5] ?? '60f', 16);
const run = new Run();
run.to(from);
const m = run.m;
let pc = 0;
const seen = new Map<string, Set<number>>();
m.hooks.exec = (p) => (pc = p);
m.hooks.read = (a) => {
  if (a < lo || a > hi) return;
  const k = `${pc.toString(16)} prg ${m.prgOffset(pc).toString(16)} ${a.toString(16)}`;
  (seen.get(k) ?? seen.set(k, new Set()).get(k)!).add(m.ram[a]);
};
run.to(to);
for (const [k, v] of [...seen].sort()) console.log(k, [...v].map((x) => x.toString(16)).join(','));
