/**
 * Draw maps whole from the cartridge (level.ts): `out/levels/<id>.png`.
 *   node --experimental-strip-types --no-warnings src/render.ts [id …]   (none: every map)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { chr, interior, interiorCount, overhead, tileAt, screenH, SCREEN_W, type MapDef } from './level.ts';

export function allMaps(): MapDef[] {
  const out: MapDef[] = [];
  for (let a = 0; a < 6; a++) {
    if (a < 5) out.push(overhead(a));
    for (let i = 0; i < interiorCount(a); i++) out.push(interior(a, i));
  }
  return out;
}

export function draw(m: MapDef, palette = m.palette): { w: number; h: number; px: Uint32Array } {
  const w = m.w * SCREEN_W;
  const h = m.h * screenH(m);
  const px = new Uint32Array(w * h);
  for (let ty = 0; ty < h / 8; ty++)
    for (let tx = 0; tx < w / 8; tx++) {
      const t = tileAt(m, tx, ty);
      for (let r = 0; r < 8; r++) {
        const base = m.chrBg * 0x1000 + (t?.tile ?? 0) * 16 + r;
        const lo = chr[base];
        const hi = chr[base + 8];
        for (let c = 0; c < 8; c++) {
          const v = t ? ((lo >> (7 - c)) & 1) | (((hi >> (7 - c)) & 1) << 1) : 0;
          const colour = t ? (v ? palette[t.group * 4 + v] : palette[0]) : 0x0f;
          px[(ty * 8 + r) * w + tx * 8 + c] = NES_RGB[colour & 0x3f];
        }
      }
    }
  return { w, h, px };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  const want = process.argv.slice(2);
  for (const m of allMaps()) {
    if (want.length && !want.includes(m.id)) continue;
    const { w, h, px } = draw(m);
    writeFileSync(`out/levels/${m.id}.png`, encodePng(px, w, h, 1));
    console.log(`${m.id}: ${m.w}×${m.h} screens, set ${m.set}, chr ${m.chrBg.toString(16)}/${m.chrSprites.toString(16)}`);
  }
}
