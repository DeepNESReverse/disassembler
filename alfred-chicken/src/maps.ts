/**
 * Every level of the cartridge drawn whole → out/levels/level-<n>.png and out/levels/maps.json
 * ({ levels: [{ n, label, w, h, pieces: [{ src, x, y, w, h }], … }] }); the gfx of each level as the
 * game loaded it (load-level.ts) → out/levels/gfx/<n>.json (CHR, palette) for check.ts and the page.
 *   node --experimental-strip-types --no-warnings src/maps.ts [level …]
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { LEVELS, level } from './level.ts';
import { loadLevel } from './load-level.ts';
import { renderLevel } from './render.ts';

const OUT = 'out/levels';
/**
 * The page's order and names (STATUS §4): the game calls its parts "stage N" (its card, PRG $1BEFB);
 * the stage records (src/experiments/stage-table.ts) give each stage's map and the rooms its doors
 * lead to, numbered in the record's order. Level 5 is the bonus room every record leads to (level 2
 * is the same map behind another header, left out). Levels 4 and 6 are in no stage's doors.
 */
export const ORDER: [number, string][] = [
  [0, 'Stage 1'], [1, 'Stage 1, room 1'],
  [16, 'Stage 2'], [17, 'Stage 2, room 1'], [20, 'Stage 2, room 2'], [18, 'Stage 2, room 3'], [19, 'Stage 2, room 4'],
  [3, 'Stage 3'], [7, 'Stage 3, room 1'], [8, 'Stage 3, room 2'], [9, 'Stage 3, room 3'],
  [10, 'Stage 4'], [12, 'Stage 4, room 1'], [11, 'Stage 4, room 2'], [14, 'Stage 4, room 3'], [15, 'Stage 4, room 4'], [13, 'Stage 4, room 5'],
  [21, 'Stage 5'], [23, 'Stage 5, room 1'], [22, 'Stage 5, room 2'],
  [5, 'Bonus'], [4, 'Level 4'], [6, 'Level 6'],
];
mkdirSync(`${OUT}/gfx`, { recursive: true });
const only = process.argv.slice(2).map(Number);
const list = only.length ? only : ORDER.map(([l]) => l);
void LEVELS;
const jsonPath = `${OUT}/maps.json`;
const maps = existsSync(jsonPath) ? JSON.parse(readFileSync(jsonPath, 'utf8')) : { levels: [] };
const hex = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');

for (const n of list) {
  const l = level(n);
  const { snap } = loadLevel(n);
  const g = { chr: snap.chr, palette: snap.palette, bgBase: snap.ctrl & 0x10 ? 0x1000 : 0 };
  writeFileSync(`${OUT}/gfx/${n}.json`, JSON.stringify({ chr: Buffer.from(g.chr).toString('base64'), palette: [...g.palette], bgBase: g.bgBase }));
  const { pixels, w, h } = renderLevel(l, g);
  const src = `level-${n}.png`;
  writeFileSync(`${OUT}/${src}`, encodePng(pixels, w, h, 1));
  const k = ORDER.findIndex(([l]) => l === n);
  const label = ORDER[k]?.[1] ?? `Level ${n}`;
  const entry = {
    n: k + 1,
    level: n,
    label,
    w,
    h,
    pieces: [{ id: `level-${n}`, label, src, x: 0, y: 0, w, h }],
    rom: { header: `$${hex(l.header, 4)}`, bank: l.bank, map: `$${hex(l.map, 4)}`, theme: l.theme, song: l.song },
  };
  maps.levels = maps.levels.filter((e: { level: number }) => e.level !== n && e.level !== undefined).concat(entry).sort((a: { n: number }, b: { n: number }) => a.n - b.n);
  console.log(`level ${n}: ${w}×${h} theme ${l.theme} bank ${l.bank} map $${hex(l.map, 4)}`);
}
writeFileSync(jsonPath, JSON.stringify(maps, null, 1) + '\n');
