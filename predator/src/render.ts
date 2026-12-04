/**
 * Every stage drawn whole from the cartridge (level.ts): `out/levels/stage-<nn>.png` (nn = `$000D`
 * in hex), 1:1, the field only (208 px; the status bar is not part of the stage). A stage of several
 * sections has them one under another, glued as the game joins them (`STEP`, STATUS §8).
 *   node --experimental-strip-types --no-warnings src/render.ts [stage hex …]   (none: every one)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { chr, decodeMap, paletteOf, walk, type MapData, type Stage } from './level.ts';

/** Pixels of a decoded map with a 4 KB background CHR bank (`bank` × 0x1000) and a palette. */
export function draw(m: MapData, palette: number[], bank: number) {
  const w = m.w * 8;
  const h = m.h * 8;
  const px = new Uint32Array(w * h);
  for (let ty = 0; ty < m.h; ty++)
    for (let tx = 0; tx < m.w; tx++) {
      const t = m.tiles[ty * m.w + tx];
      const g = m.pal[(ty >> 1) * (m.w / 2) + (tx >> 1)];
      const base = bank * 0x1000 + t * 16;
      for (let r = 0; r < 8; r++) {
        const lo = chr[base + r];
        const hi = chr[base + r + 8];
        for (let c = 0; c < 8; c++) {
          const v = ((lo >> (7 - c)) & 1) | (((hi >> (7 - c)) & 1) << 1);
          px[(ty * 8 + r) * w + tx * 8 + c] = NES_RGB[(v ? palette[g * 4 + v] : palette[0]) & 0x3f];
        }
      }
    }
  return { w, h, px };
}

/**
 * Section k + 1 lies right under section k, its top `STEP` px under k's (STATUS §8): the hero falling
 * out of k's bottom comes into k + 1 at the same x, and the two share one 16-px block row (k's last
 * two tile rows are k + 1's first two). Drawn in order, so in that row the lower section shows.
 */
export const STEP = 192;

/** A stage's picture: its sections top to bottom, and where each starts (y). */
export function renderStage(s: Stage) {
  const parts = s.sections.map((_, k) => draw(decodeMap(s, k), paletteOf(s), s.chrBackground));
  const w = parts[0].w;
  const tops = parts.map((_, k) => k * STEP);
  const h = tops[tops.length - 1] + parts[0].h;
  const px = new Uint32Array(w * h);
  parts.forEach((p, k) => px.set(p.px, tops[k] * w));
  return { w, h, px, tops, sectionHeight: parts[0].h };
}

export const stageFile = (n: number) => `stage-${n.toString(16).padStart(2, '0')}.png`;

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  const want = new Set(process.argv.slice(2).map((h) => parseInt(h, 16)));
  for (const s of walk().stages) {
    if (want.size && !want.has(s.number)) continue;
    const { w, h, px } = renderStage(s);
    writeFileSync(`out/levels/${stageFile(s.number)}`, encodePng(px, w, h, 1));
    console.log(`stage ${s.number.toString(16)}: record $${s.record.toString(16)}, bank ${s.bank}, ${s.sections.length} × ${w} px, ${w}×${h}`);
  }
}
