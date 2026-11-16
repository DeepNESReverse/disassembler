// Level 1 shot test (STATUS §19, §20): from a frame, B tapped standing with Cyberdyne's gun at power 6,
// src/shots-hurt.ts installed; the enemy's slot $1E (health $04E7, state $05A8) frame by frame.
//   node --experimental-strip-types --no-warnings src/experiments/death-check.ts [from]
import { Run } from '../run.ts';
import { shotsHurt } from '../shots-hurt.ts';
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
const run = new Run();
for (let i = 0; i < 400; i++) run.pads[1535 + i] = i % 12 < 2 ? 2 : 0;
run.to(1535);
const m = run.m;
shotsHurt(m);
const log: string[] = [];
let last = '';
for (let f = 1536; f <= 1935; f++) {
  m.ram[0xe9] = 1; m.ram[0xea] = 6; m.ram[0xeb] = 56;
  run.to(f);
  const k = `0547=${m.ram[0x547 + 0x1e].toString(16)} hp=${m.ram[0x4e7 + 0x1e]} state=${m.ram[0x5a8 + 0x1e].toString(16)}`;
  if (k !== last) log.push(`${f}: ${k}`);
  last = k;
  if (f === 1760) writeFileSync('runs/death-1760.png', encodePng(m.ppu.pixels, WIDTH, HEIGHT, 2));
}
console.log(log.slice(-12).join('\n'));
