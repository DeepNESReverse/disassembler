/**
 * Frames the page shows dark inside a stage (take-pack.ts found the field on no map: matching ≤ 0.5),
 * e.g. stage 2's area $0A part 3 at 0:23-0:33. Per frame: the piece, the camera, the field's world
 * place as take-pack.ts takes it, the share of tiles matching there, and the best share and its
 * offset within ±64 px — is the field off the map, or the map not as the game draws it?
 *
 *   node --experimental-strip-types src/experiments/dark-frames.ts from to [step]
 */
import { Run } from '../run.ts';
import { decodeMap, entryOfArea, header, pieces, SECTION_AREAS, verticalTop, type MapData } from '../level.ts';
import { knownId } from '../maps.ts';

// Either from to [step], or one argument: a comma list of frames.
const list = process.argv[2].includes(',') ? process.argv[2].split(',').map(Number).sort((p, q) => p - q) : null;
const [from, to, step] = [Number(process.argv[2]), Number(process.argv[3]), Number(process.argv[4] ?? 8)];
const frames = list ?? Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const run = new Run();
const m = run.m as unknown as { ram: Uint8Array; lineX: number[]; lineY: number[]; ppu: { vram: Uint8Array; bank(n: number): number; mask: number } };
const h2 = (n: number) => n.toString(16).padStart(2, '0');
const all = pieces();
function matching(zn: MapData, x: number, y: number, bottom = 192) {
  let ok = 0, n = 0;
  for (let sy = 4; sy < bottom; sy += 16)
    for (let sx = 4; sx < 256; sx += 16) {
      const tx = (x + sx) >> 3, ty = (y + sy) >> 3;
      if (tx < 0 || ty < 0 || tx >= zn.w || ty >= zn.h) continue;
      const px = (m.lineX[sy] + sx) & 511, py = m.lineY[sy] % 480;
      const nt = (px >> 8) | (py >= 240 ? 2 : 0);
      n++;
      if (m.ppu.vram[m.ppu.bank(nt) + ((py % 240) >> 3) * 32 + ((px & 255) >> 3)] === zn.tiles[ty * zn.w + tx]) ok++;
    }
  return n ? ok / n : 0;
}
const near = (d: number, n: number) => (((d % n) + n + n / 2) % n) - n / 2;
for (const f of frames) {
  run.to(f);
  const r = m.ram;
  const e = entryOfArea(r[0xc5]);
  const k = SECTION_AREAS.has(r[0xc5]) ? r[0x732] : 0;
  const id = knownId(`${h2(e)}${k ? `-${k}` : ''}`);
  const p = all.find((q) => q.id === id);
  const pal = [...(m.ppu as unknown as { palette: Uint8Array }).palette.subarray(0, 16)].map(h2).join(' ');
  if (!p) { console.log(`f ${f}: no piece (${id}) $71 ${h2(r[0x71])} mask ${h2(m.ppu.mask)} pal ${pal}`); continue; }
  const zn = decodeMap(p.h, p.h.lastPage + 1, p.h.vertical);
  const camX = ((r[0x7a] << 24) >> 16) + r[0x5f];
  const top = Math.max(0, zn.h * 8 - 192), y0 = m.lineY[0] % 240, off = (v: number) => (v < 0 ? -v : v > top ? v - top : 0);
  const w = p.h.vertical ? { x: 0, y: verticalTop(r, m.lineY[0]) } : { x: camX + near(m.lineX[0] - camX, 256), y: off(y0 - 240) < off(y0) ? y0 - 240 : y0 };
  const bottom = Number(process.env.BOTTOM ?? (p.h.vertical ? 100 : 192));
  let best = { s: -1, dx: 0, dy: 0 };
  for (let dy = -64; dy <= 64; dy += 8) for (let dx = -64; dx <= 64; dx += 8) {
    const s = matching(zn, w.x + dx, w.y + dy, bottom);
    if (s > best.s) best = { s, dx, dy };
  }
  const lines = [0, 40, 100, 140, 191].map((l) => `${l}:${m.lineX[l]},${m.lineY[l]}`).join(' ');
  console.log(`f ${f}: ${id}${p.h.vertical ? ' (vertical)' : ''} ${zn.w * 8}x${zn.h * 8} mask ${h2(m.ppu.mask)} cam ${r[0x7a]}:${r[0x5f]} / ${r[0x7b]}:${r[0x63]} w ${w.x},${w.y} match ${matching(zn, w.x, w.y, bottom).toFixed(2)} best ${best.s.toFixed(2)} at ${best.dx},${best.dy}; lines ${lines}; jackie ${r[0x610]},${r[0x620]} $71 ${h2(r[0x71])} pal ${pal}`);
}
