/**
 * Draw the areas whole from the cartridge (level.ts): `out/levels/e<entry>.png`, one per entry of the
 * area table, with the header's background CHR (R0, R1) and palette.
 *   node --experimental-strip-types --no-warnings src/render.ts [entry hex …]   (none: every one)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { chr, decodeMap, header, pieces, type Header, type MapData } from './level.ts';

/** The CHR byte offset of background tile `t` with R0/R1 (1-KB units, 2-KB banks) at $0000/$0800. */
export const bgTileOffset = (t: number, r0: number, r1: number) =>
  ((t < 0x80 ? r0 : r1) & 0xfe) * 0x400 + (t & 0x7f) * 16;

/**
 * The background banks per 32-px column (a vertical piece: per row) the game drew a piece with in the
 * run (take-pack.ts → out/levels/chr-columns.json). An area can switch R0/R1 midway (`$C7`, set by an
 * event at `$9E3A`, applied at `$9F4B` from the table at `$9F82`: area 2's temple gate turns R0 from the
 * waterfall's 6/8/A to `$0C`, STATUS §4); where the run never was, the header's.
 */
const CHR_COLUMNS: Record<string, ([number, number] | null)[]> = existsSync('out/levels/chr-columns.json')
  ? JSON.parse(readFileSync('out/levels/chr-columns.json', 'utf8'))
  : {};

export function draw(m: MapData, palette: number[], r0: number, r1: number, columns: ([number, number] | null)[] = [], vertical = false) {
  const w = m.w * 8;
  const h = m.h * 8;
  const px = new Uint32Array(w * h);
  for (let ty = 0; ty < m.h; ty++)
    for (let tx = 0; tx < m.w; tx++) {
      const t = m.tiles[ty * m.w + tx];
      const g = m.pal[(ty >> 1) * (m.w / 2) + (tx >> 1)];
      const c = columns[vertical ? ty >> 2 : tx >> 2];
      const base = bgTileOffset(t, c ? c[0] : r0, c ? c[1] : r1);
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

/** A piece drawn: `pages` defaults to the header's last page + 1, stacked when it is vertical. */
export function renderHeader(h: Header, pages?: number, id?: string) {
  const m = decodeMap(h, pages ?? h.lastPage + 1, h.vertical);
  return { header: h, m, ...draw(m, h.palette, h.r0, h.r1, (id && CHR_COLUMNS[id]) || [], h.vertical) };
}
export const renderEntry = (entry: number, pages?: number) => renderHeader(header(entry), pages);

/** The pieces with a layout of their own (later areas reuse earlier layouts: restart points). */
export function distinctPieces() {
  const drawn = new Map<string, string>();
  const out: { piece: ReturnType<typeof pieces>[number]; sameAs?: string }[] = [];
  for (const p of pieces()) {
    const key = `${p.h.bank} ${p.h.layout} ${p.h.blocks}`;
    out.push({ piece: p, sameAs: drawn.get(key) });
    if (!drawn.has(key)) drawn.set(key, p.id);
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  const want = new Set(process.argv.slice(2));
  for (const { piece: p, sameAs } of distinctPieces()) {
    if (want.size && !want.has(p.id)) continue;
    if (sameAs) {
      console.log(`piece ${p.id} (area $${p.c5.toString(16)}): the layout of ${sameAs}`);
      continue;
    }
    const { header: h, w, h: height, px } = renderHeader(p.h, undefined, p.id);
    writeFileSync(`out/levels/${p.id}.png`, encodePng(px, w, height, 1));
    console.log(`piece ${p.id} (area $${p.c5.toString(16)}): bank ${h.bank} layout $${h.layout.toString(16)} ${h.vertical ? 'vertical' : 'horizontal'} pages ${h.lastPage + 1} ${w}×${height}`);
  }
}
