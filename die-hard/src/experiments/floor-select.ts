/**
 * The floor a new game starts on: `LDA #$05 / STA $0497` at `$977F` (bank 5) sets the floor index
 * when the game starts (who-writes over the run: frame 205). A Genie code there with each value 0-7,
 * the TAS's own presses from power-on, a picture once the floor is up.
 *   node --experimental-strip-types --no-warnings src/experiments/floor-select.ts [frame 330]
 * Out: runs/floor-select/<k>.png, and the floor cells.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';
import { encode, gameGenie } from '../game-genie.ts';

const at = Number(process.argv[2] ?? 330);
mkdirSync('runs/floor-select', { recursive: true });
for (let k = 0; k < 8; k++) {
  const run = new Run();
  const code = { address: 0x977f, value: k, compare: 0x05 };
  gameGenie(run.m, [code]);
  // The TAS's presses only until the game starts; John then stands.
  for (let f = 210; f < run.pads.length; f++) run.pads[f] = 0;
  run.to(at);
  const r = run.m.ram;
  writeFileSync(`runs/floor-select/${k}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
  console.log(`${encode(code)} floor ${k}: $0497=${r[0x497]} $048F=${r[0x48f]} chr $64=${r[0x64]} $65=${r[0x65]} x=${r[0xa1] + 256 * r[0xa2]} y=${r[0xa3] + 240 * r[0xa4]}`);
}
