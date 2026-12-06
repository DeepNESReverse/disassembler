/**
 * Level 1's corridor stairs on the headless NES (STATUS §4b): which way each stairs record of table 4
 * (bank 5 `$9914`, read at `$DD8C-$DE08`) takes Harry, by the key it wants and by what the screen does.
 *
 * - In: street A door $020 (Up on the door, door-visit.ts' way: the camera moved until the door
 *   routine's column `$00/$01` at `$D9C7` is the door's); at `$DA09` (the corridor's entry, `$00/$01` =
 *   the column to show) the column is replaced by the stairs record's from column, so the game builds
 *   that corridor screen itself and stands Harry there (`$BE19`: x $80, y $56).
 * - Then Up, or Down, held; the stairs fire when `$DA05` runs again. Kept: the key, the joypad byte
 *   `$05` the routine tested (`$DDD5`: `BIT #$04`), which of `$06A6`/`$06A7` it set (`$DDE5`/`$DDF5`),
 *   Harry's y `$41` and x `$1F` (object slot $0C: the sprites follow it, not slot $10) every frame from the press to the new screen (the walk-in the game
 *   plays by `$DAC5`: `$CD11-$CD26` for `$06A6`, `$CD2C-$CD41` for `$06A7`), his column after.
 *
 *   node --experimental-strip-types --no-warnings src/experiments/stairs-visit.ts [record hex …]
 *   → out/levels/stairs-checked.json
 */
import { writeFileSync } from 'node:fs';
import { Visit, BUTTON } from '../visit.ts';
import { saveState, loadState } from '../../libs/kit/src/machine.ts';
import { prgAt } from '../level.ts';

const b5 = (a: number) => prgAt(5, a);
const hex = (n: number, w = 3) => n.toString(16).padStart(w, '0');
const col = (lo: number, hi: number) => ((hi & 0x1f) << 8) | lo;
const records: { at: number; from: number; flag: number; to: number }[] = [];
for (let a = 0x9914; b5(a + 1) !== 0; a += 4) records.push({ at: a, from: col(b5(a), b5(a + 1)), flag: b5(a + 1) & 0xe0, to: col(b5(a + 2), b5(a + 3)) });
const only = process.argv.slice(2).map((s) => parseInt(s, 16));

const v = new Visit(1);
const m = v.m, r = m.ram;
const e6 = () => r[0xe6] | (r[0xe7] << 8);
const hcol = () => (e6() + ((r[0x1f] + (r[6] & 15)) >> 4)) & 0xffff;

let seen = -1, entry = -1, dda05 = 0, joy = -1, set = '';
m.hooks.exec = (p) => {
  if (p === 0xd9c7) seen = r[0] | (r[1] << 8);
  if (p === 0xda09 && entry >= 0) { r[0] = entry & 255; r[1] = entry >> 8; entry = -1; }
  if (p === 0xda05) dda05++;
  if (p === 0xddd5) joy = r[5];
  if (p === 0xdde5) set = '06A7';
  if (p === 0xddf5) set = '06A6';
};
// To street A's door $020: the camera moved until the door routine's column is the door's; the state
// just before the press that goes in is kept, and every try starts from it.
let atDoor = saveState(m);
for (let t = 0; t < 30; t++) {
  atDoor = saveState(m);
  seen = -1;
  v.press(BUTTON.up, 1).wait(3);
  if (r[0xca] === 3) break;
  if (seen < 0) continue;
  const c = (e6() + ((0x20 - seen) << 16 >> 16)) & 0xffff;
  r[0xe6] = c & 255; r[0xe7] = c >> 8;
}
if (r[0xca] !== 3) throw new Error('the street door did not open');
const out: object[] = [];
for (const rec of records) {
  if (only.length && !only.includes(rec.at)) continue;
  for (const key of ['up', 'down'] as const) {
    loadState(m, atDoor);
    entry = rec.from;
    v.press(BUTTON.up, 1).wait(3);
    for (let k = 0; k < 30; k++) v.wait(10);
    if (r[0xca] !== 3) throw new Error('not in a corridor');
    const stood = hcol(), y0 = r[0x41];
    dda05 = 0; joy = -1; set = '';
    const trace: number[] = [];
    let n = 0;
    for (; n < 200 && dda05 === 0; n++) v.press(key === 'up' ? BUTTON.up : BUTTON.down, 1), trace.push(r[0x41]);
    // Harry's y and x until the new screen (the walk-in happens before `$DA05`, after `$DAC5` the rebuild).
    const fired = dda05 > 0;
    const walk: number[] = [];
    for (let k = 0; k < 300; k++) v.wait(1), walk.push(r[0x41]);
    out.push({
      record: '$' + hex(rec.at, 4), from: hex(rec.from), flag: hex(rec.flag, 2), to: hex(rec.to), key, stood: hex(stood), y0,
      fired, joy: joy < 0 ? null : hex(joy, 2), set, framesToFire: fired ? n : null,
      yTrace: [Math.min(...trace), Math.max(...trace), trace[trace.length - 1]], walk: walk.filter((y, i) => i === 0 || y !== walk[i - 1]).slice(0, 40), after: fired ? hex(hcol()) : null, ca: r[0xca], yAfter: r[0x41],
    });
  }
}
writeFileSync(new URL('../../out/levels/stairs-checked.json', import.meta.url), JSON.stringify({ records: out }, null, 1) + '\n');
for (const o of out as Record<string, unknown>[]) if (o.fired) console.log(o.record, o.from, o.flag, '→', o.to, o.key, 'joy', o.joy, o.set, 'y', JSON.stringify(o.yTrace), 'walk', JSON.stringify(o.walk), 'after', o.after);
console.log(`${out.length} tries, ${out.filter((o) => (o as { fired: boolean }).fired).length} fired`);
