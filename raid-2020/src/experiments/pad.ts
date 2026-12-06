/**
 * Shared by this game's experiments: a pad script ("wait 600, start 10, …", as shots.ts reads it)
 * turned into a buttons-per-frame function, and a machine from power-on.
 */
import { BUTTON, Machine } from '../../libs/kit/src/machine.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
import { game } from '../../libs/kit/src/game.ts';

export const newMachine = () => new Machine(romFile(), game().machine);

export const buttonsOf = (spec: string) =>
  spec.split('+').reduce((b, k) => b | (BUTTON[(k === 'a' || k === 'b' ? k.toUpperCase() : k) as keyof typeof BUTTON] ?? 0), 0);

/** The pad of each frame (index = frames run before it) for a script of `wait N` / `<buttons> N`. */
export function padScript(script: string): number[] {
  const pads: number[] = [];
  for (const step of script.split(',').map((s) => s.trim()).filter(Boolean)) {
    const [verb, arg] = step.split(/\s+/);
    const n = Number(arg ?? 1);
    const b = verb === 'wait' ? 0 : buttonsOf(verb);
    for (let i = 0; i < n; i++) pads.push(b);
  }
  return pads;
}

import { Run } from '../../libs/kit/src/run.ts';

/** Level 1 by our pad script, then `pad` (default right) held from movie frame 490 on, B every other frame with `fire`. */
export function walkRun(pad = 0x80, fire = false): Run {
  const run = new Run();
  const m = run.m;
  run.to(489);
  const prev = m.nes.beforeVblank!;
  m.nes.beforeVblank = () => { prev(); m.nes.buttons = pad | (fire && run.frame % 2 ? 0x02 : 0); };
  return run;
}
