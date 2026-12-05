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
mkdirSync(`${OUT}/gfx`, { recursive: true });
const only = process.argv.slice(2).map(Number);
const list = only.length ? only : [...Array(LEVELS).keys()];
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
  const entry = {
    n,
    label: `Level ${n}`,
    w,
    h,
    pieces: [{ src, x: 0, y: 0, w, h }],
    rom: { header: `$${hex(l.header, 4)}`, bank: l.bank, map: `$${hex(l.map, 4)}`, theme: l.theme, song: l.song },
  };
  maps.levels = maps.levels.filter((e: { n: number }) => e.n !== n).concat(entry).sort((a: { n: number }, b: { n: number }) => a.n - b.n);
  console.log(`level ${n}: ${w}×${h} theme ${l.theme} bank ${l.bank} map $${hex(l.map, 4)}`);
}
writeFileSync(jsonPath, JSON.stringify(maps, null, 1) + '\n');
