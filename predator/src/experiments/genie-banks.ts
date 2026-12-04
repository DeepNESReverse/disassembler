/**
 * Every Game Genie address of the known codes (fceux/KNOWN-CODES.md): which banks the game reads
 * there over the whole run and with what values (STATUS §10). A code takes wherever the byte read
 * is its compare value: it is safe when only its own bank is read there with that value.
 *   node --experimental-strip-types --no-warnings src/experiments/genie-banks.ts
 */
import { readFileSync } from 'node:fs';
import { Run } from '../run.ts';
import { decode } from '../game-genie.ts';

const codes = [...readFileSync(new URL('../../fceux/KNOWN-CODES.md', import.meta.url), 'utf8').matchAll(/\b[APZLGITYEOXUKSVN]{8}\b/g)].map((m) => [m[0], decode(m[0])] as const);
const byAddress = new Map(codes.map(([s, c]) => [c.address, { code: s, ...c }]));
const run = new Run();
const m = run.m;
const reads = new Map<number, Map<string, number>>();
let pc = 0;
m.hooks.exec = (p) => { pc = p; };
m.hooks.read = (a) => {
  const c = byAddress.get(a);
  if (!c) return;
  const bank = m.prgOffset(a) >> 14;
  const v = m.peek(a);
  const k = `bank ${bank} ${v === c.compare ? 'compare' : 'other ' + v.toString(16)}${a === pc ? ' (opcode)' : ''}`;
  if (!reads.has(a)) reads.set(a, new Map());
  reads.get(a)!.set(k, (reads.get(a)!.get(k) ?? 0) + 1);
};
run.to(run.pads.length - 1);
for (const [a, c] of [...byAddress].sort((p, q) => p[0] - q[0])) {
  const r = reads.get(a);
  const compares = r ? [...r.keys()].filter((k) => k.includes('compare')).map((k) => k.split(' ')[1]) : [];
  const banks = new Set(compares);
  console.log(`${c.code} $${a.toString(16).toUpperCase()}: ${r ? [...r].map(([k, n]) => `${k} ×${n}`).join(', ') : 'never read on the run'}${banks.size > 1 ? '  ← COLLIDES' : ''}`);
}
