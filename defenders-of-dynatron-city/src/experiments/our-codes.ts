/**
 * Our codes (STATUS §6), each from a frame of the run with and without, one number measured:
 *   - enemies die at one hit: $B18A adds the attacker's damage ($AD6B by kind) to the enemy's $0540,Y
 *     and kills it when that reaches $B1E0[$07FA] (3, 3, 4, 4 … 8 by streets cleared): `CMP $B1E0,Y`
 *     at $B1AA pointed at $BB02 (eleven bytes ≤ 1 in the same bank 9);
 *   - no capture: HEALTH 0 puts the hero down ($AA81 bank 13 `LDA $EB` / `BEQ`: $070E = $60, a fall),
 *     and when $070E runs out the menu opens on the next hero ($D3F7 → $D464, $8173): the downed one is
 *     captured; a direction pressed at 0 does it at once ($D407 `LDA $EB` / `BNE`, $D411). Both
 *     `LDA $EB` → `LDA $80` (the area, never 0 in play);
 *   - infinite power: $D37E takes a power's cost from $9C; `STA $9C` at $D390 → `BIT $9C`; and a new
 *     game's power FF (shown as no gauge, a power then fails) → FE, the full gauge ($A68E, $A6A4);
 *   node --experimental-strip-types --no-warnings src/experiments/our-codes.ts [name …]
 */
import { encode } from '../../libs/kit/src/game-genie.ts';
import { A, Trials, U } from './trials.ts';

export const OURS = {
  oneHit: [encode({ address: 0xb1ab, value: 0x02, compare: 0xe0 }), encode({ address: 0xb1ac, value: 0xbb, compare: 0xb1 })],
  noCapture: [encode({ address: 0xaa82, value: 0x80, compare: 0xeb }), encode({ address: 0xd408, value: 0x80, compare: 0xeb })],
  powerKept: [encode({ address: 0xd390, value: 0x24, compare: 0x85 })],
  powerFull: [encode({ address: 0xa68e, value: 0xfe, compare: 0xff }), encode({ address: 0xa6a4, value: 0xfe, compare: 0xff })],
};
const want = process.argv.slice(2);
const on = (n: string) => !want.length || want.some((w) => n.includes(w));
const t = new Trials([590, 800, 4700]);
const r = t.r;
const m = t.m;
const h = (v: number) => v.toString(16).padStart(2, '0');

if (on('one hit')) {
  // Kills: an enemy put in its dying state ($AE32 STA $06C0,Y with $96/$9D); hits: $B18A's calls.
  let kills = 0, hits = 0;
  m.hooks.exec = (pc) => {
    if (pc === 0xae32 && m.bankAt(pc) === 9) kills++;
    if (pc === 0xb18a && m.bankAt(pc) === 9) hits++;
  };
  for (const from of [800, 4700])
    t.compare(`one hit (from ${from})`, [['the game', null], ['one hit', { gg: OURS.oneHit.join(' ') }]], from, 600, () => { kills = hits = 0; return {}; }, () => {}, () => `${hits} hits, ${kills} enemies down`);
  m.hooks.exec = undefined;
}

if (on('capture')) {
  // HEALTH put to 2 at 4700: the run's hits at 4803-4815 take it to 0.
  t.compare('no capture', [['the game', null], ['no capture', { gg: OURS.noCapture.join(' ') }]], 4700, 400,
    () => ({ heroes: [] as string[] }), (f, a) => { const s = `$E7 ${r[0xe7]} HEALTH ${h(r[0xeb])}`; if (a.heroes[a.heroes.length - 1]?.endsWith(s) !== true) a.heroes.push(`${f}: ${s}`); },
    (a) => a.heroes.slice(0, 6).join(' → '), { poke: { 0xeb: 2 } });
}

if (on('power')) {
  // POWER put to FE (full) at 4700, Up+A tapped: Ms. Megawatt's power.
  const tap = (f: number) => (f % 20 < 2 ? U | A : 0);
  t.compare('power used', [['the game', null], ['power kept', { gg: OURS.powerKept.join(' ') }]], 4700, 300,
    () => ({ low: 255, last: 0 }), (f, a) => { a.low = Math.min(a.low, r[0x9c]); a.last = r[0x9c]; }, (a) => `POWER $9C lowest ${h(a.low)}, last ${h(a.last)}`, { pads: tap, poke: { 0x9c: 0xfe } });
  t.compare('a new game\'s power', [['the game', null], ['power full', { gg: OURS.powerFull.join(' ') }]], 590, 210,
    () => ({ p: '' }), (f, a) => { if (f === 800) a.p = [0x9c, 0x9d, 0x9e, 0x9f].map((c) => h(r[c])).join(' '); }, (a) => `$9C-$9F on frame 800: ${a.p}`);
}
