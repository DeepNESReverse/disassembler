/**
 * Ripley knocked down although untouchable? Level <n>, a seeded wander with $03C8 held at $4A (the
 * Action Replay code's value: bit 3 set, so the blink shows her) and without: the player's slot-0
 * cells ($0400 state, $04C0 animation) as they change, and the code that wrote them (bank:PC).
 * Run: node --experimental-strip-types --no-warnings src/experiments/knock.ts <level 0-11> [frames]
 */
import { BUTTON } from '../machine.ts';
import { cardState } from '../teleport.ts';

const level = Number(process.argv[2] ?? 0), frames = Number(process.argv[3] ?? 6000);
for (const cheat of [false, true]) {
  const { m } = cardState(level);
  const seen = new Map<string, number>();
  let f = -1, pc = 0;
  m.hooks.exec = (p) => { pc = p; };
  m.hooks.write = (a, v) => {
    if (a !== 0x400 && a !== 0x4c0 && a !== 0x3c8) return;
    if (a === 0x3c8 && cheat) return;
    const k = `$${a.toString(16)}=${v.toString(16)} by ${m.bankAt(pc)}:$${pc.toString(16)}`;
    if (!seen.has(k)) seen.set(k, f);
  };
  m.nes.beforeVblank = () => { if (cheat) m.ram[0x3c8] = 0x4a; };
  m.frames(280);
  let seed = 3;
  const rand = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
  const dirs = [BUTTON.right, BUTTON.left, BUTTON.right, BUTTON.down, BUTTON.up];
  let left = 0, held = 0, lost = 0, last = m.ram[0x74a];
  for (f = 0; f < frames; f++) {
    if (left-- <= 0) { held = dirs[Math.floor(rand() * dirs.length)]; left = 30 + Math.floor(rand() * 120); }
    m.frame(held | (rand() < 0.08 ? BUTTON.A : 0) | (rand() < 0.3 ? BUTTON.B : 0));
    const h = m.ram[0x74a];
    if (h < last) lost += last - h;
    last = h;
  }
  console.log(cheat ? '== $03C8 held $4A' : '== no cheat', 'health lost', lost);
  for (const [k, at] of seen) console.log(' ', k, 'first at', at);
}
