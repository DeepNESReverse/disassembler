/**
 * Which attacks hurt an enemy, by how much, and does it go down: from a frame of the run with a
 * scripted pad, each enemy hit ($B18A, bank 9) with the attacker's kind, its damage $AD6B[kind], the
 * enemy's total $0540,Y after, and the kills ($AE32). With the one-hit code too (src/experiments/our-codes.ts).
 *   [STREETS=n] node --experimental-strip-types --no-warnings src/experiments/attack-probe.ts [from …]
 * STREETS puts $07FA (streets cleared: the enemies' toughness $B1E0[n], 3 … 8) at `from`.
 */
import { encode } from '../../libs/kit/src/game-genie.ts';
import { A, B, D, L, R, Trials, U } from './trials.ts';

const ONE_HIT = [encode({ address: 0xb1ab, value: 0x02, compare: 0xe0 }), encode({ address: 0xb1ac, value: 0xbb, compare: 0xb1 })].join(' ');
const froms = process.argv.slice(2).map(Number);
const FROMS = froms.length ? froms : [4700, 1700, 12500, 17400];
const t = new Trials(FROMS);
const m = t.m;
const r = t.r;
let log: string[] = [];
m.hooks.exec = (pc) => {
  if (pc < 0xa000 || pc >= 0xc000 || m.bankAt(pc) !== 9) return;
  if (pc === 0xb1aa) log.push(`f${t.run.frame + 1} hit k${(r[0x600 + r[0x89]] & 0x1f).toString(16)} total ${m.cpu.a}`);
  if (pc === 0xae32) log.push(`f${t.run.frame + 1} DOWN`);
};
const pads: [string, (f: number) => number][] = [
  ['B tapped', (f) => (f % 10 < 2 ? B : 0)],
  ['A tapped', (f) => (f % 10 < 2 ? A : 0)],
  ['Up+A held', () => U | A],
  ['B tapped, walking right', (f) => R | (f % 10 < 2 ? B : 0)],
  ['B tapped, walking left', (f) => L | (f % 10 < 2 ? B : 0)],
  ['Down+B', (f) => D | (f % 10 < 2 ? B : 0)],
];
for (const from of FROMS)
  for (const [name, pad] of pads)
    for (const [label, set] of [['game', null], ['one hit', { gg: ONE_HIT }]] as const) {
      log = [];
      t.trial(set, from, 400, () => {}, { pads: pad, poke: process.env.STREETS ? { 0x7fa: Number(process.env.STREETS) } : {} });
      console.log(`${from} hero $E7 ${r[0xe7]} ${name} [${label}]: ${log.slice(0, 14).join(', ') || '-'}`);
    }
