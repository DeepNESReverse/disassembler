/**
 * The scripts (src/objects.ts) against the run: every entry the runner `$A8D1` places (its kind write
 * `$A9B0`, the entry `$7E`) set beside the decoded entry — kind, x and y in the slot after the entry's
 * last byte is read (`$A9D1`) — and every object a generator sends (`$812F`) with the generator's
 * kind byte (STATUS §8).
 *   node --experimental-strip-types --no-warnings src/experiments/spawns.ts
 */
import { Run } from '../run.ts';
import { scriptOf, GENERATOR } from '../objects.ts';

const run = new Run();
const m = run.m;
const cpu = m.cpu as unknown as { x: number; y: number; a: number };
const scripts = [...Array(12).keys()].map((s) => scriptOf(s));
let placed = 0;
let same = 0;
const bad: string[] = [];
const taken = scripts.map(() => new Set<number>());
const sent = new Map<string, number>();
m.hooks.exec = (pc) => {
  if (pc === 0xa9d1 && m.prgOffset(pc) === 0x129d1) {
    const s = m.ram[0x42];
    const n = m.ram[0x7e];
    const x = cpu.x;
    const e = scripts[s][n];
    placed++;
    taken[s].add(n);
    const got = [m.ram[0x424 + x], m.ram[0x47e + x], m.ram[0x4a2 + x], m.ram[0x5d4 + x]];
    const ok = e && got[0] === e.kind && got[1] === e.x && got[2] === e.y && (e.sends === null || got[3] === e.sends);
    if (ok) same++;
    else if (bad.length < 20) bad.push(`f${run.frame + 1} scene ${s} entry ${n}: slot ${x} has ${got.map((v) => v.toString(16)).join(' ')}, decoded ${e ? `${e.kind.toString(16)} ${e.x.toString(16)} ${e.y.toString(16)} ${e.sends?.toString(16)}` : 'none'}`);
  }
  if (pc === 0x812f && m.prgOffset(pc) === 0x1412f) {
    const k = `scene ${m.ram[0x42]} kind ${cpu.a.toString(16)}`;
    sent.set(k, (sent.get(k) ?? 0) + 1);
  }
};
run.to(run.pads.length - 1);
console.log(`${placed} entries placed, ${same} as decoded`);
for (const b of bad) console.log(`  ${b}`);
for (let s = 0; s < 12; s++) console.log(`scene ${s}: ${taken[s].size} of ${scripts[s].length} entries taken; not: ${scripts[s].filter((e) => !taken[s].has(e.n)).map((e) => e.n).join(' ')}`);
console.log(`sent by generators (kind $${GENERATOR.toString(16)}): ${[...sent].map(([k, v]) => `${k}×${v}`).join(', ')}`);
