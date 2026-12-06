/**
 * Which presses matter, and from which frame does each screen take its press? After a prefix script,
 * a one-frame press of <button> on frame f (scanned from..to step) — does the background palette
 * change within 40 frames (the next screen)? Prints the first f that works, and what the game does
 * with presses of the other buttons there.
 *   presses.ts "<prefix script>" <button> <from> <to> [step]
 */
import { newMachine, padScript, buttonsOf } from './pad.ts';
import { saveState, loadState } from '../../libs/kit/src/machine.ts';

const [prefix, button, fromA, toA, stepA = '1'] = process.argv.slice(2);
const pads = padScript(prefix);
const [from, to, step] = [Number(fromA), Number(toA), Number(stepA)];
const m = newMachine();
const hex = (a: Uint8Array) => [...a.subarray(0, 16)].join(',');
while (m.nes.frame < from) m.frame(pads[m.nes.frame] ?? 0);
const works = (f: number, b: number) => {
  const s = saveState(m);
  while (m.nes.frame < f) m.frame(pads[m.nes.frame] ?? 0);
  const before = hex(m.ppu.palette);
  m.frame(b);
  let changed = -1;
  for (let i = 0; i < 40 && changed < 0; i++) { m.frame(0); if (hex(m.ppu.palette) !== before) changed = m.nes.frame; }
  loadState(m, s);
  return changed;
};
for (let f = from; f <= to; f += step) {
  const c = works(f, buttonsOf(button));
  if (c >= 0) {
    const others = ['start', 'select', 'a', 'b', 'right'].map((k) => `${k}:${works(f, buttonsOf(k)) >= 0 ? 'yes' : 'no'}`);
    console.log(`first press that works: ${button} on frame ${f} (the press is the pad of frame index ${f}) -> new screen on ${c}; on that frame ${others.join(' ')}`);
    process.exit(0);
  }
}
console.log(`no ${button} press from ${from} to ${to} changes the screen`);
