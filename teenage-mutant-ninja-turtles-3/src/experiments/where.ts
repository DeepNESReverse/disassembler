/**
 * Where on its area's map a frame's field lies: every place (x, y) on 8 px, searched over the whole
 * area, scored by the field's tiles (lines 0-191) that agree with the decoded map; the best few,
 * beside the camera cells.
 *   node --experimental-strip-types --no-warnings src/experiments/where.ts <frame> …
 */
import { Run } from '../run.ts';
import { area, tileAt } from '../level.ts';

const frames = process.argv.slice(2).map(Number).sort((a, b) => a - b);
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };
const nt = new Uint8Array(0x1000);
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 239) for (let n = 0; n < 4; n++) nt.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
};
const shown = (sx: number, sy: number) => {
  const px = (m.lineX[sy] + sx) & 511;
  const py = m.lineY[sy] % 480;
  const n = (px >> 8) | (py >= 240 ? 2 : 0);
  return nt[n * 0x400 + ((py % 240) >> 3) * 32 + ((px & 255) >> 3)];
};
for (const f of frames) {
  run.to(f - 1);
  const prev = m.ram.slice();
  run.to(f);
  const a = area(prev[0x58]);
  const fine = (m.lineX[100] & 7) | 0;
  const fineY = (m.lineY[100] - 100) & 7;
  const scores: { x: number; y: number; ok: number }[] = [];
  for (let y = -fineY; y < a.rows * 240; y += 8)
    for (let x = -fine; x < a.columns * 256; x += 8) {
      let ok = 0;
      for (let sy = 8; sy < 184; sy += 16)
        for (let sx = 8; sx < 248; sx += 16) {
          const t = tileAt(a, (x + sx) >> 3, (y + sy) >> 3);
          if (t && t.tile === shown(sx, sy)) ok++;
        }
      scores.push({ x, y, ok });
    }
  scores.sort((p, q) => q.ok - p.ok);
  console.log(
    `frame ${f} area ${prev[0x58]} camera ${prev[0x761] | (prev[0x762] << 8)},$0764=${prev[0x764]} $0763=${prev[0x763]}: best ${scores
      .slice(0, 4)
      .map((s) => `${s.x},${s.y} (${s.ok}/165)`)
      .join('  ')}`,
  );
}
