// The story scenes between the areas (STATUS §8): the run's frames with the picture on but no area
// of the page set up (`$A6` an interlude area, or before its set-up), each stretch with the lines its
// picture takes (any pixel not the backdrop's colour) — to choose which 201 of the 240 lines the
// page's camera window shows of them.
//   node --experimental-strip-types --no-warnings src/experiments/scene-rows.ts
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { pageOf } from '../maps.ts';
import { Run } from '../run.ts';

const run = new Run();
let setUp = -1;
const exec = run.m.hooks.exec;
run.m.hooks.exec = (pc) => {
  exec?.(pc);
  if (pc === 0xc8f7) setUp = run.m.ram[0xa6];
};
type Stretch = { area: number; from: number; to: number; top: number; bottom: number };
const out: Stretch[] = [];
for (let f = 1; f < run.pads.length; f++) {
  run.to(f);
  const area = run.m.ram[0xa6];
  if (setUp === area && pageOf(area)) continue;
  const px = run.m.ppu.pixels;
  let top = HEIGHT, bottom = -1;
  const back = px[0];
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++)
      if (px[y * WIDTH + x] !== back) {
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        break;
      }
  if (bottom < 0) continue;
  const last = out[out.length - 1];
  if (last && last.area === area && f - last.to <= 10) {
    last.to = f;
    last.top = Math.min(last.top, top);
    last.bottom = Math.max(last.bottom, bottom);
  } else out.push({ area, from: f, to: f, top, bottom });
}
for (const s of out) console.log(`area ${String(s.area).padStart(2)} frames ${s.from}-${s.to}: lines ${s.top}-${s.bottom}`);
