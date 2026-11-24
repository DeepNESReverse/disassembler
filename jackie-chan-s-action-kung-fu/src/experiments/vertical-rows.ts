/**
 * The climb (piece 0b-3) at one frame: per 8-px row of the field (lines 0-191), the PPU's tiles next
 * to the map's at y = camera + dy, `.` where they agree, `#` where not; the field's row and the map
 * row it is held against. Which rows part: the fold (256-px pages in 240 lines), or the whole field.
 *
 *   node --experimental-strip-types src/experiments/vertical-rows.ts <frame> [dy]
 */
import { Run } from '../run.ts';
import { decodeMap, pieces } from '../level.ts';

const f = Number(process.argv[2] ?? 18000), dy = Number(process.argv[3] ?? 32);
const run = new Run();
const m = run.m as unknown as { ram: Uint8Array; lineX: number[]; lineY: number[]; ppu: { vram: Uint8Array; bank(n: number): number } };
const p = pieces().find((q) => q.id === '0b-3')!;
const zn = decodeMap(p.h, p.h.lastPage + 1, p.h.vertical);
run.to(f);
const cam = m.ram[0x7b] * 256 + m.ram[0x63];
const y0 = cam + dy;
console.log(`frame ${f}: cam ${cam}, map y ${y0}; lineY[0] ${m.lineY[0]} lineY[100] ${m.lineY[100]}`);
for (let sy = 0; sy < 192; sy += 8) {
  const py = m.lineY[sy] % 480;
  const nt = py >= 240 ? 2 : 0;
  const ty = (y0 + sy) >> 3;
  let row = '';
  for (let tx = 0; tx < 32; tx++) {
    const got = m.ppu.vram[m.ppu.bank(nt) + ((py % 240) >> 3) * 32 + tx];
    const want = ty < zn.h ? zn.tiles[ty * zn.w + tx] : -1;
    row += got === want ? '.' : '#';
  }
  console.log(`line ${String(sy).padStart(3)} nt row ${String((py % 240) >> 3).padStart(2)} map row ${String(ty).padStart(3)} (page ${ty >> 5} row ${ty & 31})  ${row}`);
}
