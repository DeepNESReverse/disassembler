/**
 * The kinds of object the run meets: the byte `$04D0,X` of each of the 16 slots (`$FF` free; the
 * interpreter reads it for every object, `object-loop.ts`), each kind with the frames and slots it
 * is first and last seen in and how many frames it lives. Slot 0 is the hero (freed, he goes).
 *   node --experimental-strip-types --no-warnings src/experiments/object-kinds.ts [to]
 */
import { Run } from '../run.ts';

const to = Number(process.argv[2] ?? 7318);
const run = new Run();
const kinds = new Map<number, { first: number; last: number; slots: Set<number>; frames: number; world: Set<number> }>();
while (run.frame < to) {
  run.to(run.frame + 1);
  for (let s = 0; s < 16; s++) {
    const k = run.m.ram[0x4d0 + s];
    if (k === 0xff) continue;
    const e = kinds.get(k) ?? { first: run.frame, last: 0, slots: new Set(), frames: 0, world: new Set() };
    e.last = run.frame;
    e.slots.add(s);
    e.frames++;
    e.world.add(run.m.ram[0x44] + 1);
    kinds.set(k, e);
  }
}
for (const [k, e] of [...kinds].sort((a, b) => a[0] - b[0])) {
  console.log(`kind $${k.toString(16).padStart(2, '0')}: frames ${e.first}-${e.last} (${e.frames} slot-frames), slots ${[...e.slots].join(',')}, worlds ${[...e.world].join(',')}`);
}
