// The street (area 1) walked instead of run: from a frame of the run, the given pads for N frames,
// logging every next-area write (`$AC` at `$E653`, the scripts' command `$45`, STATUS §9) and every
// `$A6` change, with the hero's map x — to find where the game takes the player off the TAS's way
// (the man who grabs Quaid on the street and the sewer, area 2). A shot at the end.
//   node --experimental-strip-types --no-warnings src/experiments/street-walk.ts <from> <frames> <pads: right|left|a|b|… joined by +> [shot.png]
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { BUTTON } from '../machine.ts';
import { Run } from '../run.ts';

const [from = '600', count = '2000', spec = 'right', out] = process.argv.slice(2);
const run = new Run();
run.to(Number(from));
const m = run.m;
const pads = spec.split('+').reduce((b, k) => b | (BUTTON[(k.length === 1 ? k.toUpperCase() : k) as keyof typeof BUTTON] ?? 0), 0);
let pc = 0;
const ex = m.hooks.exec;
m.hooks.exec = (p) => {
  ex?.(p);
  pc = p;
};
const w = m.hooks.write;
const heroX = () => ((m.ram[0x11] << 8) | m.ram[0x10]) + m.ram[0x270] * 2 + (m.ram[0x2e0] & 1);
let f = Number(from);
m.hooks.write = (a, v) => {
  w?.(a, v);
  if (a === 0xac && pc === 0xe653) console.log(`frame ${f}: next area ${v} (script at $${(m.ram[0x6d] | (m.ram[0x6e] << 8)).toString(16)}), hero x ${heroX()}`);
};
let area = m.ram[0xa6];
for (let i = 0; i < Number(count); i++, f++) {
  m.frame(pads);
  if (m.ram[0xa6] !== area) console.log(`frame ${f}: area ${area} → ${(area = m.ram[0xa6])}`);
  if (i % 200 === 0) console.log(`  frame ${f}: hero x ${heroX()} y ${m.ram[0x250] * 2 + 39}, camera ${(m.ram[0x11] << 8) | m.ram[0x10]}`);
}
if (out) writeFileSync(out, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
