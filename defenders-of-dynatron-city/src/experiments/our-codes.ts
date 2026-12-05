/**
 * Our codes (STATUS §6), each from a frame of the run with and without, one number measured:
 *   (enemies at one hit: src/experiments/one-hit.ts)
 *   - no capture: HEALTH 0 puts the hero down ($AA81 bank 13 `LDA $EB` / `BEQ`: $070E = $60, a fall),
 *     and when $070E runs out the menu opens on the next hero ($D3F7 → $D464, $8173): the downed one is
 *     captured; a direction pressed at 0 does it at once ($D407 `LDA $EB` / `BNE`, $D411). Both
 *     `LDA $EB` → `LDA $80` (the area, never 0 in play);
 *   - infinite power: $D37E takes a power's cost from $9C; `STA $9C` at $D390 → `BIT $9C`; and a new
 *     game's power FF (shown as no gauge, a power then fails) → FE, the full gauge ($A68E, $A6A4);
 *   node --experimental-strip-types --no-warnings src/experiments/our-codes.ts [name …]
 */
import { encode } from '../../libs/kit/src/game-genie.ts';
import { Trials } from './trials.ts';

export const OURS = {
  noCapture: [encode({ address: 0xaa82, value: 0x80, compare: 0xeb }), encode({ address: 0xd408, value: 0x80, compare: 0xeb })],
  powerKept: [encode({ address: 0xd390, value: 0x24, compare: 0x85 })],
  powerFull: [encode({ address: 0xa68e, value: 0xfe, compare: 0xff }), encode({ address: 0xa6a4, value: 0xfe, compare: 0xff })],
};
const want = process.argv.slice(2);
const on = (n: string) => !want.length || want.some((w) => n.includes(w));
const t = new Trials([590, 17600, 31150]);
const r = t.r;
const h = (v: number) => v.toString(16).padStart(2, '0');

if (on('capture')) {
  // HEALTH put to 4 at 31 150 (the Proto Cola factory, Buzz Saw Girl): the run's hit on 31 205 (4) empties it.
  t.compare('no capture', [['the game', null], ['no capture', { gg: OURS.noCapture.join(' ') }]], 31150, 400,
    () => ({ heroes: [] as string[] }), (f, a) => { const s = `$E7 ${r[0xe7]} HEALTH ${h(r[0xeb])}`; if (a.heroes[a.heroes.length - 1]?.endsWith(s) !== true) a.heroes.push(`${f}: ${s}`); },
    (a) => a.heroes.slice(0, 6).join(' → '), { poke: { 0xeb: 4 } });
}

if (on('power')) {
  // The run's own powers in the Mega Mall from 17 600 (Buzz Saw Girl, POWER FE → AE by 17 880).
  t.compare('power used', [['the game', null], ['power kept', { gg: OURS.powerKept.join(' ') }]], 17600, 300,
    () => ({ low: 255, last: 0 }), (f, a) => { a.low = Math.min(a.low, r[0x9c]); a.last = r[0x9c]; }, (a) => `POWER $9C lowest ${h(a.low)}, last ${h(a.last)}`);
  t.compare('a new game\'s power', [['the game', null], ['power full', { gg: OURS.powerFull.join(' ') }]], 590, 210,
    () => ({ p: '' }), (f, a) => { if (f === 800) a.p = [0x9c, 0x9d, 0x9e, 0x9f].map((c) => h(r[c])).join(' '); }, (a) => `$9C-$9F on frame 800: ${a.p}`);
}
