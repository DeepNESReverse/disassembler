/**
 * Every area the run visits drawn whole from the cartridge (level.ts) → out/levels/a<n>.png: its
 * own columns (`width`, at most 128) of 13 blocks (16 px each), the background pattern table at PPU `$1000` as the
 * area's set-up filled the CHR RAM, the header's background palette, `b & 3` per block.
 * Also out/levels/a<n>.json (the area as level.ts decodes it: columns, the CHR RAM, the palette —
 * loadArea reads it back) and areas.json (each area's frame, sections and header).
 *   node --experimental-strip-types --no-warnings src/render.ts [area …]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { BLOCKS, COLUMNS, decodeArea, runAreas, tileOf, usedColumns, type Area } from './level.ts';

/** The background's pattern table: the CHR RAM's second half (STATUS §4). */
export const BG_TABLE = 0x1000;

/** An area's pixels (0xRRGGBB), its own columns (`all`: every decoded one) × 16 by BLOCKS × 16. */
export function renderArea(a: Area, all = false): { rgb: Uint32Array; width: number; height: number } {
  const cols = all ? COLUMNS : usedColumns(a);
  const width = cols * 16, height = BLOCKS * 16;
  const rgb = new Uint32Array(width * height);
  a.columns.slice(0, cols).forEach((col, cx) =>
    col.forEach((b, by) => {
      const pal = b & 3;
      for (let q = 0; q < 4; q++) {
        const t = tileOf(b, q);
        const ox = cx * 16 + (q & 1) * 8, oy = by * 16 + (q >> 1) * 8;
        for (let y = 0; y < 8; y++) {
          const lo = a.chr[BG_TABLE + t * 16 + y], hi = a.chr[BG_TABLE + t * 16 + 8 + y];
          for (let x = 0; x < 8; x++) {
            const v = ((lo >> (7 - x)) & 1) | (((hi >> (7 - x)) & 1) << 1);
            rgb[(oy + y) * width + ox + x] = NES_RGB[a.palette[pal * 4 + v] & 0x3f];
          }
        }
      }
    })
  );
  return { rgb, width, height };
}

if (import.meta.main) {
  mkdirSync('out/levels', { recursive: true });
  const only = process.argv.slice(2).map(Number);
  const meta: Record<number, unknown> = {};
  // The areas the run never visits (STATUS §9): set up in place of the office (area 3), the
  // street's way out.
  const visited = runAreas();
  const forced = Array.from({ length: 23 }, (_, n) => n).filter((n) => !visited.has(n));
  const list: [number, number, boolean][] = [
    ...[...visited].map(([area, from]): [number, number, boolean] => [area, from, false]),
    ...forced.map((area): [number, number, boolean] => [area, visited.get(3)!, true]),
  ];
  for (const [area, from, force] of list) {
    if (only.length && !only.includes(area)) continue;
    const a = decodeArea(area, from, force);
    const { rgb, width, height } = renderArea(a);
    writeFileSync(`out/levels/a${area}.png`, encodePng(rgb, width, height, 1));
    writeFileSync(`out/levels/a${area}.json`, JSON.stringify({ ...a, chr: Buffer.from(a.chr).toString('base64') }));
    meta[area] = { frame: a.frame, width: a.width, id: a.id, sections: a.sections, header: a.header, ...(force ? { forced: true } : {}) };
    const h = (n: number) => n.toString(16).toUpperCase();
    console.log(
      `area ${area}${force ? ' (forced)' : ''}: set up at ${a.frame}, id ${h(a.id)} record ${h(a.record)}-${h(a.end)}, ${a.width} columns (${usedColumns(a)} used), sections ${a.sections.join(' ')}`
    );
  }
  if (!only.length) writeFileSync('out/levels/areas.json', JSON.stringify(meta, null, 1));
}
