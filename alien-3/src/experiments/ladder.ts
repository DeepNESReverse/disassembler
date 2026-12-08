/**
 * Ripley on level 1's ladder at X 860 (STATUS §19): walked there, Down held, then Up — every write of
 * her Y ($0460) by the code that wrote it and the step, and the climb's speed in px a frame.
 * Run: node --experimental-strip-types --no-warnings src/experiments/ladder.ts
 */
import { BUTTON } from '../machine.ts';
import { cardState, loadState } from '../teleport.ts';
import { saveState } from '../machine.ts';

const { m } = cardState(0);
// untouchable, so the aliens there do not throw her about
m.nes.beforeVblank = () => { m.ram[0x3c8] = 0x4a; };
m.frames(280);
const X = () => m.ram[0x420] | (m.ram[0x440] << 8), Y = () => m.ram[0x460] | (m.ram[0x480] << 8);
let pc = 0;
m.hooks.exec = (p) => { pc = p; };
const ys = new Map<string, number>();
let on = false;
m.hooks.write = (a, v) => {
  if (!on || a !== 0x460) return;
  const k = `Y by ${m.bankAt(pc)}:$${pc.toString(16)} anim ${m.ram[0x4c0].toString(16)} step ${((v - m.ram[0x460]) << 24) >> 24}`;
  ys.set(k, (ys.get(k) ?? 0) + 1);
};
for (let i = 0; i < 600 && X() < 840; i++) m.frame(BUTTON.right);
// a step at a time to the right until Down takes her down the ladder
for (let tries = 0; tries < 30; tries++) {
  const s = saveState(m);
  const y0 = Y();
  for (let i = 0; i < 20; i++) m.frame(BUTTON.down);
  const went = Y() !== y0;
  loadState(m, s);
  if (went) break;
  m.frame(BUTTON.right);
  for (let i = 0; i < 4; i++) m.frame(0);
}
console.log('at', X(), Y());
on = true;
for (const [pad, name] of [[BUTTON.down, 'down'], [BUTTON.up, 'up']] as const) {
  const y0 = Y();
  for (let i = 0; i < 60; i++) m.frame(pad);
  console.log(name, `y ${y0} → ${Y()}: ${((Y() - y0) / 60).toFixed(2)} px a frame, anim ${m.ram[0x4c0].toString(16)}`);
}
for (const [k, n] of [...ys].sort((a, b) => b[1] - a[1])) console.log(' ', k, '×', n);
