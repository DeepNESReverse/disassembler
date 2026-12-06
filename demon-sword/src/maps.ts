/**
 * Every map of the cartridge drawn whole (src/render.ts) → out/levels/map-<n>.png, and the page's
 * levels (src/pages.ts: a stage's two maps side by side) → out/levels/maps.json.
 *   node --experimental-strip-types --no-warnings src/maps.ts
 *
 * The names (STATUS §4): the game names no level. Its only words are STAGE CLEAR, PLAYER READY,
 * MISS MATCH and GAME OVER (PRG $1AB98-$1AC08, letters from $C0). The stage is `$57 >> 1` (`$DEC1`
 * stores it in `$0210`); maps 7-9 are rooms entered from a stage and left back to it (`$EF8C`: `$57`
 * from `$0287`), named by what they show.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { MAPS } from './level.ts';
import { drawMap } from './render.ts';
import { PAGES } from './pages.ts';

const MAP_LABELS = ['Stage 1-1', 'Stage 1-2', 'Stage 2-1', 'Stage 2-2', 'Stage 3-1', 'Stage 3-2', 'Stage 4', 'Statue room', 'Blue room 1', 'Blue room 2'];

const dir = 'out/levels';
mkdirSync(dir, { recursive: true });
const size: { w: number; h: number }[] = [];
for (let n = 0; n < MAPS; n++) {
  const p = drawMap(n);
  const px = new Array<number>(p.w * p.h);
  for (let i = 0; i < px.length; i++) px[i] = (p.rgb[i * 3] << 16) | (p.rgb[i * 3 + 1] << 8) | p.rgb[i * 3 + 2];
  writeFileSync(`${dir}/map-${String(n).padStart(2, '0')}.png`, encodePng(px, p.w, p.h, 1));
  size.push({ w: p.w, h: p.h });
}
const levels = PAGES.map((page, i) => {
  const pieces = page.parts.map(({ map, x, y }) => ({
    id: `map-${map}`,
    label: MAP_LABELS[map],
    src: `map-${String(map).padStart(2, '0')}.png`,
    x,
    y,
    ...size[map],
  }));
  const w = Math.max(...pieces.map((p) => p.x + p.w));
  const h = Math.max(...pieces.map((p) => p.y + p.h));
  console.log(`${i + 1} ${page.label}: ${w}×${h} (${pieces.map((p) => p.id).join(' + ')})`);
  return { n: i + 1, label: page.label, maps: page.parts.map((p) => p.map), w, h, pieces };
});
writeFileSync(`${dir}/maps.json`, JSON.stringify({ levels }, null, 1) + '\n');
