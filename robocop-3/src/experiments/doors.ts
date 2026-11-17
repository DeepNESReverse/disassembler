/**
 * Where the doors are (STATUS §4): the run's frames with `$0664` set (the player at a door), as
 * runs of frames with the level, the player's x on the map and the pad byte `$00`.
 *   node --experimental-strip-types --no-warnings src/experiments/doors.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const r = run.m.ram;
let open: { from: number; level: number; x0: number; x1: number; v: number } | null = null;
const shut = (f: number) => {
  if (!open) return;
  console.log(`level ${open.level + 1}: $0664 = ${open.v.toString(16)} on frames ${open.from}-${f - 1}, hero x ${open.x0}-${open.x1}`);
  open = null;
};
for (let f = 790; f < run.pads.length; f++) {
  run.to(f);
  const x = (r[0x84] << 8) | r[0x77];
  if (r[0x664]) {
    if (open && open.v === r[0x664]) open.x1 = x;
    else (shut(f), (open = { from: f, level: r[0x03], x0: x, x1: x, v: r[0x664] }));
  } else shut(f);
}
shut(run.pads.length);
