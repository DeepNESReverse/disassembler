/**
 * When the game draws columns of a page past the area's four (`$CF3C`: the camera's x high byte set to
 * 4 for one column, from `$0644:$0645`, so the screen list's entry after the row's fourth), and when an
 * event resets it (`$CF31`): the frames, the area and the camera, first and last call of each stretch.
 *   node --experimental-strip-types --no-warnings src/experiments/extra-columns.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const end = run.pads.length - 1;
const calls: { f: number; pc: number; area: number; x: number; y: number; col: number }[] = [];
const exec = run.m.hooks.exec;
run.m.hooks.exec = (pc) => {
  exec?.(pc);
  if (pc === 0xcf3c || pc === 0xcf31) {
    const r = run.m.ram;
    calls.push({ f: run.frame + 1, pc, area: r[0x422], x: r[0xd0] | (r[0xd1] << 8), y: r[0xd2] | (r[0xd3] << 8), col: r[0x644] | (r[0x645] << 8) });
  }
};
run.to(end);
let last: (typeof calls)[0] | null = null;
for (const c of calls) {
  if (!last || c.pc !== last.pc || c.f - last.f > 60) console.log(`frame ${c.f}: $${c.pc.toString(16)} area ${c.area} camera ${c.x},${c.y} column at ${c.col.toString(16)}`);
  last = c;
}
console.log(`${calls.length} calls`);
