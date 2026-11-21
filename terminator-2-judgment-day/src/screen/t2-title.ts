/**
 * Terminator 2's title screen (the head) as a Screen. Writes runs/title-original.png (and without sprites).
 *   node --experimental-strip-types --no-warnings src/screen/t2-title.ts
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { Run } from '../run.ts';
import type { Machine } from '../machine.ts';
import { capture, render } from './screen.ts';

export const TITLE_FRAME = 1100;
/**
 * The title as a player sees it: the TAS's pads off from 1 012 (the run presses Start at once and leaves the
 * title while it is still black, its sprites half laid), so the title stands from 1 013 to 1 490 with every
 * sprite in place and the palette faded in (src/experiments/title-anim.ts). `machine` for a patched ROM.
 */
export function titleRun(machine?: Machine) {
  const run = new Run(machine);
  for (let f = 1012; f <= TITLE_FRAME + 2; f++) run.pads[f] = 0;
  run.to(TITLE_FRAME);
  return run;
}
export function titleScreen(machine?: Machine) {
  const run = titleRun(machine);
  return capture(run.m);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const sc = titleScreen();
  writeFileSync('runs/title-original.png', encodePng(render(sc), 256, 240, 2));
  writeFileSync('runs/title-original-bg.png', encodePng(render(sc, false), 256, 240, 2));
  console.log('chr slots', sc.chrSlots.map((o) => (o / 1024).toString(16)).join(' '), 'ctrl', sc.ctrl.toString(16));
}
