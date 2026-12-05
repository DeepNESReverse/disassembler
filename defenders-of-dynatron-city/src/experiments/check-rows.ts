/**
 * Where on the field check.ts' misses lie: for the frames given, the tile rows (0-23) of the field
 * whose tiles differ from the map at the place.ts camera, with a count per row and the PPU's tiles.
 *   node --experimental-strip-types --no-warnings src/experiments/check-rows.ts 21300 29500 13400
 */
import { Run } from '../../libs/kit/src/run.ts';
import { areaAt, decodeMap } from '../level.ts';

const run = new Run();
for (const f of process.argv.slice(2).map(Number)) {
  run.to(f);
  const m = run.m, r = m.ram, id = r[0x80];
  const map = decodeMap(areaAt(id));
  const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
  const cam = r[0x14] * 256 + r[0x13], sx = m.lineX[100];
  const wx = cam + (((((sx - cam) % 512) + 512 + 256) % 512) - 256);
  const rows = new Map<number, Set<string>>();
  for (let k = 0; k < 33; k++) {
    const mc = (wx >> 3) + k;
    if (mc < 0 || mc >= map.w) continue;
    const pc = ((sx >> 3) + k) & 63, nt = ppu.bank((pc >> 5) & 1);
    for (let row = 0; row < 24; row++) {
      const t = ppu.vram[nt + row * 32 + (pc & 31)], want = map.tiles[row * map.w + mc];
      if (t !== want) (rows.get(row) ?? rows.set(row, new Set()).get(row)!).add(`${t.toString(16)}/${want.toString(16)}`);
    }
  }
  console.log(`f ${f} area ${id.toString(16)}: ` + [...rows].map(([row, s]) => `row ${row} ×${s.size} (${[...s].slice(0, 4).join(' ')})`).join('; '));
}
