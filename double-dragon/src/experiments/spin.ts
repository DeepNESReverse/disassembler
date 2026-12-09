/** The main thread's spin waiting for the NMI during a mission (TAS frames 2000-2005): the most executed PCs. */
import { Run } from '../run.ts';
const run = new Run();
run.to(2000);
const m = run.m;
const n = new Map<number, number>();
m.hooks.exec = (pc) => n.set(pc, (n.get(pc) ?? 0) + 1);
run.to(2005);
console.log([...n].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([p, c]) => `${p.toString(16)}:${c}`).join(' '));
