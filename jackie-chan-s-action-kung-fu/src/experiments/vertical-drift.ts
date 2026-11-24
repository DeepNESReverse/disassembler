/**
 * Stage 2's climb (area $0a part 4, piece 0b-3, vertical): take-pack.ts places the field at
 * y = camera `$7B·256+$63` and stops showing it when under half its tiles match the map. Here, per
 * frame, how well the field matches at that y and at the best y near it (every 8 px within ±320):
 * whether the map and the camera part by a drift (the 256-px pages folded into 240 lines).
 *
 *   node --experimental-strip-types src/experiments/vertical-drift.ts [from] [to] [step]
 */
import { Run } from '../run.ts';
import { decodeMap, pieces } from '../level.ts';

const [from, to, step] = [Number(process.argv[2] ?? 15300), Number(process.argv[3] ?? 18400), Number(process.argv[4] ?? 150)];
const run = new Run();
const m = run.m as unknown as { ram: Uint8Array; lineX: number[]; lineY: number[]; ppu: { vram: Uint8Array; bank(n: number): number } };
const p = pieces().find((q) => q.id === '0b-3')!;
const zn = decodeMap(p.h, p.h.lastPage + 1, p.h.vertical);

function matching(x: number, y: number): number {
  let ok = 0, all = 0;
  for (let sy = 4; sy < 192; sy += 16)
    for (let sx = 4; sx < 256; sx += 16) {
      const tx = (x + sx) >> 3, ty = (y + sy) >> 3;
      if (tx < 0 || ty < 0 || tx >= zn.w || ty >= zn.h) continue;
      const px = (m.lineX[sy] + sx) & 511;
      const py = m.lineY[sy] % 480;
      const nt = (px >> 8) | (py >= 240 ? 2 : 0);
      all++;
      if (m.ppu.vram[m.ppu.bank(nt) + ((py % 240) >> 3) * 32 + ((px & 255) >> 3)] === zn.tiles[ty * zn.w + tx]) ok++;
    }
  return all ? ok / all : 0;
}

console.log(`0b-3: ${zn.w}×${zn.h} tiles`);
for (let f = from; f <= to; f += step) {
  run.to(f);
  const r = m.ram;
  const cam = r[0x7b] * 256 + r[0x63];
  let best = -1, at = 0;
  for (let y = cam - 320; y <= cam + 320; y += 8) {
    const v = matching(0, y);
    if (v > best) (best = v), (at = y);
  }
  console.log(`f ${f}: cam ${cam} match ${matching(0, cam).toFixed(2)}; best ${best.toFixed(2)} at ${at} (${at - cam >= 0 ? '+' : ''}${at - cam})`);
}
