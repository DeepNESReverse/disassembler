/**
 * Every area of the loader's tables (0-69, level.ts) drawn whole to out/levels/area-NN.png, with a
 * line per area: its screens, map/attribute pointers, metatile set, CHR halves and palette address.
 *   node --experimental-strip-types --no-warnings src/experiments/draw-areas.ts
 */
import { AREAS } from '../level.ts';
import { writeArea } from '../render.ts';

const h = (n: number, w = 4) => n.toString(16).padStart(w, '0');
for (let id = 0; id < AREAS; id++) {
  const { a, w, h: ht } = writeArea(id);
  console.log(
    `area ${String(id).padStart(2)}: ${a.screens} scr ${w}×${ht}  map $${h(a.map)} attr $${h(a.attrs)} set ${a.set} (bank ${a.mtBank} $${h(a.mtBase)})` +
      `  chr ${a.chr.map((c) => h(c, 2)).join('/')}  pal $${h(a.palPtr)} → chr ${h(a.palOffset, 5)}  info ${h(a.info, 2)}`,
  );
}
