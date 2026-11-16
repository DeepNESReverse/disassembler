/**
 * Can the truck stop's biker on a motorbike (`$0A`, handler `$B96E`) be killed? (STATUS §23.) The run to
 * `from`, then the play page's gun as Game Genie codes (gun, ammo, askShot, takeMark, oneBlow), the
 * T-800 facing right and standing, B every 12 frames — or, with PUNCH=1, no codes and B (a punch) as
 * the biker comes in reach. Per frame the biker is on: its place, the T-800's, its hit flags `$04E8`
 * (bit 0 a shot's mark, 6 a fist on it, 7 touching the T-800), health, state, and the T-800's health.
 * HOOK=1 adds the play page's shots-hurt (src/shots-hurt.ts), with which a shot kills it.
 *   node --experimental-strip-types --no-warnings src/experiments/biker-shot.ts [from] [frames]
 */
import { gameGenie } from '../game-genie.ts';
import { Run } from '../run.ts';
import { SETS } from './gg-try.ts';
import { shotsHurt } from '../shots-hurt.ts';

const from = Number(process.argv[2] ?? 2345);
const count = Number(process.argv[3] ?? 330);
const punch = !!process.env.PUNCH;
const walk = Number(process.env.WALK ?? 4);
const run = new Run();
// Right for WALK frames (to face the biker and wake it), then B taps standing.
for (let i = 0; i < count + 2; i++) run.pads[from + i] = i < walk ? 128 : i % 12 < 2 ? 2 : 0;
run.to(from);
if (!punch) gameGenie(run.m, (process.env.SETS ?? 'gun,ammo,askShot,takeMark,oneBlow').split(',').flatMap((s) => SETS[s]));
const m = run.m;
// HOOK=1: the play page's shots-hurt too (the biker dies of a shot, STATUS §24).
if (process.env.HOOK) shotsHurt(m);
const w = (a: number) => m.ram[a] | (m.ram[a + 1] << 8);
let last = '';
const marks = { shot: 0, fist: 0, touch: 0 };
for (let f = from + 1; f <= from + count; f++) {
  run.to(f);
  for (let s = 2; s < 0x20; s += 2) {
    if (m.ram[0x547 + s] !== 0x0a && m.ram[0x547 + s] !== 0x08) continue;
    const h = m.ram[0x4e8 + s];
    if (h & 1) marks.shot++;
    if (h & 0x40) marks.fist++;
    if (h & 0x80) marks.touch++;
    const line = `slot ${s.toString(16)} health ${m.ram[0x4e7 + s]} state ${(m.ram[0x5a8 + s] & 0x7f).toString(16)} flags ${h.toString(2).padStart(8, '0')}; T-800 health ${m.ram[0xe7] ?? '?'} $04E7 ${m.ram[0x4e7]}`;
    if (line !== last || f % 30 === 0) console.log(`${f}: kind ${m.ram[0x547 + s].toString(16)} x ${w(0x427 + s)}, T-800 x ${w(0x427)} — ${line}`);
    last = line;
  }
}
console.log(`frames with a shot's mark on a biker ${marks.shot}, a fist ${marks.fist}, touching ${marks.touch}; shots flying now ${m.ram[0xed]}`);
