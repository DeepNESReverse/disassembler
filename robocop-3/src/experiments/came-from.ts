/**
 * How the run reaches an address: the instructions executed just before it (the last three PCs), by
 * how often, between two frames — for code reached by a branch, a JMP or an RTS-table rather than a JSR.
 *   node --experimental-strip-types --no-warnings src/experiments/came-from.ts <address hex> <from> <to>
 */
import { Run } from '../run.ts';

const target = parseInt(process.argv[2], 16);
const [from, to] = process.argv.slice(3).map(Number);
const run = new Run();
run.to(from);
const last: number[] = [];
const seen = new Map<string, number>();
const exec = run.m.hooks.exec;
run.m.hooks.exec = (p) => {
  exec?.(p);
  if (p === target) {
    const k = last.map((a) => `$${a.toString(16)}`).join(' < ');
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  last.unshift(p);
  last.length = Math.min(last.length, 3);
};
run.to(to);
for (const [k, n] of [...seen].sort((p, q) => q[1] - p[1])) console.log(`${n}× after ${k}`);
