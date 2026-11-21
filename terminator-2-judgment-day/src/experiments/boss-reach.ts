// §46: the bar's boss hard to hit — the player's fist reaches as the T-800's, the boss's picture farther. The fist
// test (bank 3, `$A5DD`-`$A5E6`: while the fist is out, $A665[$E3] < 0, the reach on the facing side + `LDA #$08`)
// and the boss's own (`$E19F LDA #$16 / JSR $DE66`: the player within 22 px across) both made EXTRA px longer
// (the boss's blow `$08F` reaches 27 px in front of him, the T-800's test 18: src/experiments probe reach). From
// `from` (the bar, the TAS's pads to there) the player kept DIST px from the boss (26: where the pictures touch), B
// every `every` frames there: the blows the boss takes (stunned, state 7; knocked, state 5; health) with EXTRA and without (EXTRA=0).
//   EXTRA=9 node --experimental-strip-types --no-warnings src/experiments/boss-reach.ts [from] [frames] [every]
import { Run } from '../run.ts';

const from = Number(process.argv[2] ?? 8515), frames = Number(process.argv[3] ?? 600), every = Number(process.argv[4] ?? 10);
const extra = Number(process.env.EXTRA ?? 9), dist = Number(process.env.DIST ?? 26);
const run = new Run(), m = run.m, r = m.ram;
m.hooks.exec = (pc) => {
  if (run.frame < from || !extra) return;
  if (pc === 0xa5e3 && m.peek(0xa5e1) === 0xa9 && m.peek(0xa5e2) === 0x08 && m.peek(0xa5e3) === 0x18) m.cpu.a = 0x08 + extra;
  if (pc === 0xe1a1 && m.peek(0xe19f) === 0xa9 && m.peek(0xe1a0) === 0x16) m.cpu.a = 0x16 + extra;
};
// EVERY=1 (§55): every blow that reaches it hurts — at $E1A6 (LDA $05A8,X: its state) a state other than 5, 6 (knocked
// back, dying) and 7 (stunned) is read as 7, so the blow goes to the hurting branch (`DEC $04E7,X`, knocked back), not
// only to the stun the next blow would hurt in. BLOW=5: the script's blows (health 4 more off first, kept at 0 or more).
const hurtAll = process.env.EVERY === '1', blow = Number(process.env.BLOW ?? 0);
const before = m.hooks.exec;
m.hooks.exec = (pc) => {
  before?.(pc);
  if (run.frame < from) return;
  if (hurtAll && pc === 0xe1a6 && m.peek(0xe1a6) === 0xbd && m.peek(0xe1a7) === 0xa8) {
    const x = m.cpu.x, st = r[0x5a8 + x] & 0x7f;
    if (st !== 5 && st !== 6 && st !== 7) r[0x5a8 + x] = (r[0x5a8 + x] & 0x80) | 7;
  }
  if (blow && pc === 0xe1c1 && m.peek(0xe1c1) === 0xde && m.peek(0xe1c2) === 0xe7 && r[0xe9] === 0) {
    const x = m.cpu.x, h = r[0x4e7 + x];
    if (h < 0x80) r[0x4e7 + x] = Math.max(0, h - (blow - 1));
  }
};
run.to(from - 1);
let boss = -1;
for (let x = 2; x < 0x20; x += 2) if (r[0x547 + x] === 0x24) boss = x;
let last = '', stuns = 0, knocks = 0, presses = 0, health0 = -1, gone = -1;
for (let f = from; f <= from + frames; f++) {
  // (keep DIST px from the boss — where the pictures touch — walking to it or back, and B on the beat there)
  const gap = boss >= 0 ? (r[0x427 + boss] | (r[0x428 + boss] << 8)) - (r[0x427] | (r[0x428] << 8)) : 99;
  const toward = gap > 0 ? 0x80 : 0x40, away = gap > 0 ? 0x40 : 0x80, d = Math.abs(gap);
  let pad = d > dist + 2 ? toward : d < dist - 2 ? away : 0;
  if (!pad && (f - from) % every === 0) { pad = 0x02; presses++; }
  if (!pad && (f - from) % every === every - 1) pad = toward; // face it
  run.pads[f] = pad;
  run.to(f);
  if (boss < 0) { for (let x = 2; x < 0x20; x += 2) if (r[0x547 + x] === 0x24) boss = x; continue; }
  const s = r[0x5a8 + boss] & 0x7f, dx = (r[0x427 + boss] | (r[0x428 + boss] << 8)) - (r[0x427] | (r[0x428] << 8));
  const k = `state ${s} health ${r[0x4e7 + boss]}`;
  if (k !== last) { if (s === 7) stuns++; if (s === 5) knocks++; console.log(`${f}: boss ${k} dx ${dx} player state $E8 ${r[0xe8].toString(16)} health ${r[0x71b]}`); last = k; }
  if (health0 < 0) health0 = r[0x4e7 + boss];
  if (r[0x547 + boss] !== 0x24 || (r[0x5a8 + boss] & 0x7f) === 6) { gone = f; break; }
}
console.log(`EXTRA ${extra}, DIST ${dist}, EVERY ${+hurtAll}, BLOW ${blow}: gone ${gone >= 0 ? `on ${gone} (${gone - from} frames)` : 'not'}; ${presses} presses, ${stuns} stuns, ${knocks} knocked back, boss health ${health0} -> ${boss >= 0 ? r[0x4e7 + boss] : '?'}`);
