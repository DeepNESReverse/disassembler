/**
 * When stage 2's tower (record 1, kind $12) is on screen in the run: the first and last frames its
 * record has sprites below $EF, with the camera then (STATUS §9).
 *   node --experimental-strip-types --no-warnings src/experiments/tower-when.ts
 */
import { Core, parseRom } from '../../libs/nes-explorer/src/core/core.ts';
import { readMovie } from '../movie.ts';
import { romFile } from '../rom.ts';

const core = new Core(parseRom(romFile()));
let first = -1, last = -1, cam0 = 0, cam1 = 0;
for (const f of readMovie()) {
  core.buttons = f.buttons;
  core.runFrame();
  const r = core.ram;
  if (r[0x63] !== 2 || r[0x81] !== 0x12 || !r[0x80] || !r[0x82]) continue;
  const at = r[0x82];
  if (r[0x200 + at] >= 0xef) continue;
  const cam = r[0x6b] * 256 + r[0x6a];
  if (first < 0) { first = f.frame; cam0 = cam; }
  last = f.frame; cam1 = cam;
}
console.log(`tower on screen from frame ${first} (camera ${cam0}) to ${last} (camera ${cam1})`);
