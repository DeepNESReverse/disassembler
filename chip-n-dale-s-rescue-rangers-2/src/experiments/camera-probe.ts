/**
 * Where is the camera in the zone's grid? For frames of the run, the screen's tiles (as the PPU drew
 * them) are matched against the decoded zone at the grid cell `$22` ± a screen, with the scroll the
 * first line was drawn with; the best offset is printed beside the RAM's candidates.
 *   node --experimental-strip-types --no-warnings src/experiments/camera-probe.ts <from> <to> <step>
 */
import { Run } from '../run.ts';
import { tileAt, zone, ZONES } from '../level.ts';

const [from, to, step] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
const ntTile = (sx: number, sy: number) => {
  const px = (m.lineX[sy] + sx) & 511;
  const py = m.lineY[sy] % 480;
  const n = (px >> 8) | (py >= 240 ? 2 : 0);
  return ppu.vram[ppu.bank(n) + ((py % 240) >> 3) * 32 + ((px & 255) >> 3)];
};
for (let f = from; f <= to; f += step) {
  run.to(f);
  const z = m.ram[0x31];
  if (z >= ZONES) continue;
  const zn = zone(z);
  const c = m.ram[0x22];
  const cx0 = (c % zn.cols) * 256;
  const cy0 = Math.floor(c / zn.cols) * 240;
  const fx = m.lineX[0] & 255;
  const fy = m.lineY[0] % 240;
  let best = { score: -1, dx: 0, dy: 0 };
  for (const dx of [-256, 0, 256])
    for (const dy of [-240, 0, 240]) {
      const cx = cx0 + fx + dx;
      const cy = cy0 + fy + dy;
      let ok = 0;
      let all = 0;
      for (let sy = 4; sy < 236; sy += 16)
        for (let sx = 4; sx < 252; sx += 16) {
          const want = tileAt(zn, (cx + sx) >> 3, (cy + sy) >> 3);
          if (!want) continue;
          all++;
          if (want.tile === ntTile(sx, sy)) ok++;
        }
      const score = all ? ok / all : 0;
      if (score > best.score) best = { score, dx, dy };
    }
  const h = (v: number) => v.toString(16).padStart(2, '0');
  console.log(
    `f${f} zone ${z} $22 ${h(c)} $23 ${h(m.ram[0x23])} fc ${h(m.ram[0xfc])} fa ${h(m.ram[0xfa])} fd ${h(m.ram[0xfd])} line0 x ${m.lineX[0]} y ${m.lineY[0]}` +
      ` best dx ${best.dx} dy ${best.dy} ${(best.score * 100).toFixed(0)}%`,
  );
}
