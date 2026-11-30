/**
 * Which columns of the object table are a slot's place: over a stretch of the run, for slot `s`,
 * the bytes of `$04E0-$06FF`'s 16-byte columns next to the camera `$03EF:$03EE` and the sprite x/y
 * the drawer gave the slot (OAM bytes written while `$10` = s), every `step` frames.
 *   node --experimental-strip-types --no-warnings src/experiments/object-columns.ts <from> <to> <slot> [step]
 */
import { Run } from '../run.ts';

const [from, to, slot, step = 20] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from);
const m = run.m;
let oam: { x: number; y: number } | null = null;
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a >= 0x200 && a < 0x300 && m.ram[0x10] === slot) {
    if ((a & 3) === 0) oam = { x: oam?.x ?? -1, y: v };
    if ((a & 3) === 3) oam = { x: v, y: oam?.y ?? -1 };
  }
};
const h = (v: number) => v.toString(16).padStart(2, '0');
const cols: number[] = [];
for (let c = 0x4e0; c < 0x700; c += 0x10) cols.push(c);
console.log(`frame  camera  oam x,y  ${cols.map((c) => c.toString(16)).join(' ')}`);
while (run.frame < to) {
  oam = null;
  run.to(run.frame + 1);
  if ((run.frame - from) % step) continue;
  const camera = m.ram[0x3ef] * 256 + m.ram[0x3ee];
  console.log(`${run.frame} ${camera} ${oam ? `${oam.x},${oam.y}` : '-'}  ${cols.map((c) => h(m.ram[c + slot])).join('  ')}`);
}
