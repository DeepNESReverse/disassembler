/**
 * Every map of the cartridge drawn whole (src/render.ts) → out/levels/map-<n>.png and
 * out/levels/maps.json (one page level per map, one piece each, labels from LABELS).
 *   node --experimental-strip-types --no-warnings src/maps.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { MAPS } from './level.ts';
import { drawMap } from './render.ts';

// The page names (STATUS §4). The game names no level: its only words are STAGE CLEAR, PLAYER READY,
// MISS MATCH and GAME OVER (PRG $1AB98-$1AC08, letters from $C0). The stage is `$57 >> 1` (`$DEC1`
// stores it in `$0210`), so maps 0-6 are stages 1-4 in two parts each but the last; maps 7-9 are
// rooms entered from a stage and left back to it (`$EF8C`: `$57` from `$0287`), named by what they show.
export const LABELS: string[] = [
  'Stage 1-1',
  'Stage 1-2',
  'Stage 2-1',
  'Stage 2-2',
  'Stage 3-1',
  'Stage 3-2',
  'Stage 4',
  'Statue room',
  'Blue room 1',
  'Blue room 2',
];
void MAPS;

const dir = 'out/levels';
mkdirSync(dir, { recursive: true });
const levels = [];
for (let n = 0; n < MAPS; n++) {
  const p = drawMap(n);
  const px = new Array<number>(p.w * p.h);
  for (let i = 0; i < px.length; i++) px[i] = (p.rgb[i * 3] << 16) | (p.rgb[i * 3 + 1] << 8) | p.rgb[i * 3 + 2];
  const src = `map-${String(n).padStart(2, '0')}.png`;
  writeFileSync(`${dir}/${src}`, encodePng(px, p.w, p.h, 1));
  levels.push({ n: n + 1, label: LABELS[n], map: n, w: p.w, h: p.h, pieces: [{ id: `map-${n}`, label: LABELS[n], src, x: 0, y: 0, w: p.w, h: p.h }] });
  console.log(`${src}: ${p.w}×${p.h}`);
}
writeFileSync(`${dir}/maps.json`, JSON.stringify({ levels }, null, 1) + '\n');
