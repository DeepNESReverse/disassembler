/**
 * What food gives (STATUS §7): from a frame of the run where a food lies on the floor (round 4-3: kind
 * $03 at x 72 y 168 from frame 19 861; round 5-2: kind $02 at x 64 y 164 from 25 840), the hero's energy
 * `$3A` is set low and the hero put 40 px left of the food at its depth (`$0360/$0380`, `$03C0`, the
 * ground `$36`); then right is held for 28 frames and B (the attack) tapped for 52. Every write to `$3A` and to the
 * food's slot state is printed, with both places every 10 frames.
 *   node --experimental-strip-types --no-warnings src/experiments/food-try.ts <frame> <x> <y> [energy hex, 10]
 */
import { Run } from '../run.ts';

const [f, x, y] = process.argv.slice(2, 5).map(Number);
const low = parseInt(process.argv[5] ?? '10', 16);
const run = new Run();
const m = run.m;
run.to(f + 20);
const slots = [...Array(16).keys()].filter((s) => s > 2 && m.ram[0x300 + s] & 0x80 && m.ram[0x320 + s] === 0x10);
console.log(`frame ${f + 20}: food in slots ${slots.join(',')} anim ${slots.map((s) => m.ram[0x580 + s].toString(16)).join(',')}, energy ${m.ram[0x3a].toString(16)}`);
m.ram[0x3a] = low;
m.ram[0x360] = (x - 40) & 255;
m.ram[0x380] = (x - 40) >> 8;
m.ram[0x3c0] = y;
m.ram[0x36] = y;
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a === 0x3a && m.ram[a] !== v) console.log(`  $3A ${m.ram[a].toString(16)} -> ${v.toString(16)} at $${pc.toString(16)} (R6 ${m.ram[0xf2]})`);
  if (slots.some((s) => a === 0x300 + s) && m.ram[a] !== v) console.log(`  food slot state ${m.ram[a].toString(16)} -> ${v.toString(16)} at $${pc.toString(16)} (R6 ${m.ram[0xf2]})`);
};
const r = m.ram;
for (let k = 0; k < 80; k++) {
  m.frame(k < 28 ? 128 : k % 8 < 4 ? 2 : 0); // right (this NES's bit 128), then B (bit 2: the attack; A jumps)
  if (k % 10 === 9) {
    const s = slots[0];
    console.log(`  +${k + 1}: hero x ${r[0x360] + 256 * r[0x380]} y ${r[0x3c0]} state $30 ${r[0x30].toString(16)}; food x ${r[0x360 + s] + 256 * r[0x380 + s]} y ${r[0x3c0 + s]} state ${r[0x300 + s].toString(16)}`);
  }
}
console.log(`energy after: ${m.ram[0x3a].toString(16)}`);
