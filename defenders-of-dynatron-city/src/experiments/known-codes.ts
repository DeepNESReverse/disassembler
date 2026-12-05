/**
 * The known codes (fceux/KNOWN-CODES.md, GameHacking.org) tried on our cartridge (STATUS §6): each
 * from a frame of the run, the same input with the code and without, one number measured.
 *   node --experimental-strip-types --no-warnings src/experiments/known-codes.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { Trials } from './trials.ts';

mkdirSync('out/hacks-work', { recursive: true });

const t = new Trials([4700, 6200, 7600, 12650, 31150]);
const r = t.r;
const h = (v: number) => v.toString(16).padStart(2, '0');

// A: the hits in the Proto Cola factory at 31 205-31 847 (Buzz Saw Girl, $E7 1: HEALTH $EB 59 → 35).
t.compare('hits in the Proto Cola factory', [['the game', null], ['Infinite Health (Ugetab) SZUXEGSA', { gg: 'SZUXEGSA' }]], 31150, 720,
  () => ({ low: 255, last: 0 }), (f, a) => { a.low = Math.min(a.low, r[0xeb]); a.last = r[0xeb]; }, (a) => `HEALTH $EB lowest $${h(a.low)}, at the end $${h(a.last)}`);

// B: the timer over two of its "minutes" (7721: $07FE 10 → F9, 10921: F9 → F8), and TIMES UP's cells.
t.compare('the timer', [
  ['the game', null],
  ['Infinite Time (Ugetab) SZUIISVK', { gg: 'SZUIISVK' }],
  ['Infinite Time (Tony Hedstrom) XTUIISVK', { gg: 'XTUIISVK' }],
  ['Infinite Timer (Minutes) (Rune) 07FE:99', { ram: '07FE:99' }],
  ['Infinite Timer (Seconds) (Rune) 07FF:99', { ram: '07FF:99' }],
], 7600, 3600, () => ({ seen: [] as string[] }), (f, a) => {
  const s = `${h(r[0x7fe])}${h(r[0x7ff])}`;
  if (f === 7601 || f % 600 === 0 || f === 11200) a.seen.push(`${f}:${s}`);
}, (a) => `$07FE$07FF ${a.seen.join(' ')}`);

// C: the money: the menu (area 7) the run opens on 12 656 shows CASH = $0702 × 5 dollars ($AB5A), but only
// ~65 frames after it opens: left open (no buttons from 12 657), its picture on frame 12 810 →
// out/hacks-work/cash-<label>.png.
for (const [label, set] of [['game', null], ['0702-FF', { ram: '0702:FF' }]] as const)
  t.trial(set, 12650, 160, (f) => {
    if (f === 12810) writeFileSync(`out/hacks-work/cash-${label}.png`, encodePng(t.m.ppu.pixels.subarray(0, 256 * 240), 256, 240, 1));
  }, { pads: (f) => (f > 12656 ? 0 : undefined) });
console.log('the menu\'s CASH on frame 12 810: out/hacks-work/cash-game.png, cash-0702-FF.png');

// D: the character cells held from 4700 (in play on 5TH AVE, Ms. Megawatt): which hero the game then runs.
for (const [cell, name] of [[0xe7, 'Character Modifier (Rune)'], [0xe1, 'Fake Character Modifier (Rune)']] as const)
  t.compare(name, [['the game', null], ...[0, 1, 2, 3, 4].map((v) => [`${h(cell)}:${h(v)}`, { ram: `00${h(cell)}:${h(v)}` }] as [string, { ram: string }])], 4700, 300,
    () => ({ low: 255, e7: new Set<number>(), x: 0 }), (f, a) => { a.low = Math.min(a.low, r[0xeb]); a.x = r[0x620] | (r[0x640] << 8); a.e7.add(r[0xe7]); },
    (a) => `HEALTH lowest $${h(a.low)}, hero x ${a.x}, $E7 in RAM ${[...a.e7].join(',')}`);

// E: the same held across the menu and a hero switch (6 255-6 322: Ms. Megawatt → Buzz Saw Girl,
// $E7 5 → 1), pictures on frames 6 300 (the menu) and 6 400 (play) → out/hacks-work/char-<cell>-<v>-<f>.png.
for (const [label, set] of [['game', null], ['e7-03', { ram: '00E7:03' }], ['e7-04', { ram: '00E7:04' }], ['e1-00', { ram: '00E1:00' }]] as const) {
  let ram = '';
  t.trial(set, 6200, 200, (f) => {
    if (f === 6300 || f === 6400) writeFileSync(`out/hacks-work/char-${label}-${f}.png`, encodePng(t.m.ppu.pixels.subarray(0, 256 * 240), 256, 240, 1));
    if (f === 6400) ram = `$E7-$EA ${[0xe7, 0xe8, 0xe9, 0xea].map((c) => h(r[c])).join(' ')} HEALTH $EB-$EE ${[0xeb, 0xec, 0xed, 0xee].map((c) => h(r[c])).join(' ')} $E1 ${h(r[0xe1])}`;
  });
  console.log(`hero switch, ${label}: on 6 400 ${ram}`);
}
