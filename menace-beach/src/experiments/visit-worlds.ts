/**
 * Every area entered as the game enters world 2: the area index `$0001` (and `$0002`, twice it,
 * the offset into the table of block lists at `$A8C3` and of starting cameras at `$B0C3`, `$D547`)
 * is set at movie frame 2200 to one less than the area wanted; the script adds 1 at 2208 and loads
 * that area as its own. After `wait` frames, with the hero kept alive and the camera driven right
 * (`src/camera.ts`) for `drive` frames: the block list the game walks (`$EC/$ED` against the
 * lists' marks), the background's look (`render.ts lookOf`) and a still.
 * Out: `<dir>/areas.json` and `<dir>/area-NN.png`.
 *   node --experimental-strip-types --no-warnings src/experiments/visit-worlds.ts <dir> [wait] [drive] [areas]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Camera } from '../camera.ts';
import { LIST_MARKS } from '../level.ts';
import { loadState, saveState } from '../machine.ts';
import { lookOf } from '../render.ts';
import { Run } from '../run.ts';

/** The areas with a block list (`$0001`): worlds 1-12 and the two short lists after world 12. */
export const AREAS = [2, 4, 6, 7, 9, 10, 12, 13, 15, 16, 18, 20, 21, 23];

const [dir, waitText = '200', driveText = '60', areasText] = process.argv.slice(2);
const areas = areasText ? areasText.split(',').map(Number) : AREAS;
mkdirSync(dir, { recursive: true });
const run = new Run();
run.to(2200);
const base = saveState(run.m);
const cam = new Camera(run.m);
const out: unknown[] = [];
for (const area of areas) {
  loadState(run.m, base);
  run.frame = 2200;
  run.m.ram[0x01] = area - 1;
  run.m.ram[0x02] = 2 * (area - 1);
  cam.speed = null;
  cam.freeze = false;
  // The title card waits for a button: A, two frames in every forty, until the index moves on.
  for (let i = 0; i < 2000 && run.m.ram[0x01] === area - 1; i++) {
    run.pads[run.frame + 1] = i % 40 < 2 ? 1 : 0;
    run.to(run.frame + 1);
  }
  for (let i = 0; i < Number(waitText); i++) {
    run.pads[run.frame + 1] = 0;
    run.to(run.frame + 1);
  }
  const look = lookOf(run.m);
  const still = (name: string) => writeFileSync(join(dir, name), encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
  still(`area-${String(area).padStart(2, '0')}.png`);
  cam.speed = 0xfc;
  cam.freeze = true;
  for (let i = 0; i < Number(driveText); i++) {
    run.pads[run.frame + 1] = 0;
    run.to(run.frame + 1);
    cam.afterFrame();
  }
  const ec = run.m.ram[0xec] | (run.m.ram[0xed] << 8);
  const list = LIST_MARKS.findIndex((mark, i) => ec >= mark && (i + 1 === LIST_MARKS.length || ec < LIST_MARKS[i + 1]));
  out.push({ area, areaCell: run.m.ram[0x01], ec: ec.toString(16), list, camera: cam.x, look });
  console.log(`area ${area}: $01=${run.m.ram[0x01]} list ${list} ($EC ${ec.toString(16)}), camera ${cam.x}, patterns $${look.patterns.toString(16)}, palette ${look.palette.map((v) => v.toString(16)).join(' ')}`);
}
writeFileSync(join(dir, 'areas.json'), JSON.stringify(out, null, 1));
