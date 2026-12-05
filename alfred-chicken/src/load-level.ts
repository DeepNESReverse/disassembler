/**
 * Any level loaded by the game itself: the TAS up to movie frame 400 (the title is done, stage 0's
 * load comes on frame 401), then the loader `$D05C` is entered with A = the level asked for instead
 * of the stage's (STATUS §4). After `FRAMES` more frames the CHR RAM, the palette and the RAM are
 * the game's for that level.
 */
import { Run } from '../libs/kit/src/run.ts';

export const BEFORE = 400;
export const FRAMES = 160;

export function loadLevel(n: number, frames = FRAMES) {
  const run = new Run();
  run.to(BEFORE);
  const cpu = run.m.nes.cpu as unknown as { a: number };
  let done = false;
  run.m.hooks.exec = (pc) => {
    if (pc === 0xd05c && !done) {
      cpu.a = n;
      done = true;
    }
  };
  run.to(BEFORE + frames);
  run.m.hooks.exec = undefined;
  if (!done) throw new Error(`the loader $D05C was not reached by frame ${BEFORE + frames}`);
  return { run, snap: run.m.ppu.snapshot(), ram: run.m.ram.slice() };
}
