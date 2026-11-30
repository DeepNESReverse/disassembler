/**
 * Our level select: the game starts world 1 by the script's operand at `$9A23` (bank 0, `01`): the
 * area `$0001` is set to it on movie frame 49 (`$D4FF LDA $00 / STA $01`) and moved on by 1 when the
 * hero is sent in (frame 126). A Genie code there with area − 1 starts the game in that area. For
 * each world, the TAS's own pads (its Start, then its presses — the title cards wait for one) from
 * power-on with the code on: the area at frame 400 and a still (`<dir>/world-NN.png`).
 *   node --experimental-strip-types --no-warnings src/experiments/level-select-try.ts <dir>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { encode, gameGenie } from '../game-genie.ts';
import { areaList, WORLDS } from '../maps.ts';
import { Run } from '../run.ts';

const dir = process.argv[2];
mkdirSync(dir, { recursive: true });
/**
 * The area the operand names: one less than the world when that is a cut scene (`$A8FF` in the area
 * table — the script moves on from it as the hero is sent in), else the world's own (a world straight
 * after another, as 4 after 3, is entered as it is named: one less lands in the world before).
 */
const operand = (area: number) => (areaList(area - 1) === 0xa8ff ? area - 1 : area);
WORLDS.forEach(({ area, name }) => {
  const code = { address: 0x9a23, value: operand(area), compare: 0x01 };
  const run = new Run();
  gameGenie(run.m, [code]);
  let at = -1;
  while (run.frame < 1200) {
    run.to(run.frame + 1);
    if (at < 0 && run.m.ram[0x01] === area && run.m.ram[0x4d0] === 0) at = run.frame;
    if (at >= 0 && run.frame >= at + 90) break;
  }
  writeFileSync(join(dir, `world-${String(area).padStart(2, '0')}.png`), encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
  console.log(`${name.padEnd(18)} ${encode(code)}  area at frame ${run.frame}: ${run.m.ram[0x01]} (the hero in from ${at})`);
});
