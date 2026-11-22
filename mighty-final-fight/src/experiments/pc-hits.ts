/**
 * On which frames the run executes some instructions, with Game Genie codes on (`GG=…`) and pads
 * changed (`PADS=from-to:bits,…`, fm2Pads' bits: R 128 L 64 D 32 U 16 Start 8 Select 4 B 2 A 1).
 *   node --experimental-strip-types --no-warnings src/experiments/pc-hits.ts <from> <to> <pc hex> …
 */
import { Run } from '../run.ts';
import { decode, gameGenie } from '../game-genie.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const pcs = new Set(process.argv.slice(4).map((x) => parseInt(x, 16)));
const run = new Run();
for (const spec of (process.env.PADS ?? '').split(',').filter(Boolean)) {
  const [range, bits] = spec.split(':');
  const [a, b] = range.split('-').map(Number);
  run.pads.fill(Number(bits), a - 1, b);
}
if (process.env.GG) gameGenie(run.m, process.env.GG.split(',').map(decode));
run.to(from);
const hits = new Map<string, number>();
const exec = run.m.hooks.exec;
run.m.hooks.exec = (p) => {
  exec?.(p);
  if (pcs.has(p)) {
    const k = `$${p.toString(16).toUpperCase()} frame ${run.frame + 1} $35=${run.m.ram[0x35].toString(16)} $97=${run.m.ram[0x97].toString(16)} $99=${run.m.ram[0x99].toString(16)}`;
    hits.set(k, (hits.get(k) ?? 0) + 1);
  }
};
run.to(to);
for (const [k, n] of hits) console.log(`${k} ×${n}`);
