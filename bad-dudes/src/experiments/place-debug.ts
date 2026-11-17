/**
 * At movie frames of the TAS: the field's scroll lines, the camera, and how many map tiles are apart
 * at the place take-pack.ts would take, for each section's drop and around it (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/experiments/place-debug.ts <frame> …
 */
import { Run } from '../run.ts';
import { changesOf, level, tileAt } from '../level.ts';

const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
function shownAt(sx: number, sy: number) {
  const px = (m.lineX[sy] + sx) & 511;
  const py = m.lineY[sy] % 480;
  const n = (px >> 8) | (py >= 240 ? 2 : 0);
  const col = (px & 255) >> 3;
  const row = (py % 240) >> 3;
  const base = ppu.bank(n);
  const attr = ppu.vram[base + 0x3c0 + (row >> 2) * 8 + (col >> 2)];
  return { tile: ppu.vram[base + row * 32 + col], palette: (attr >> ((((row >> 1) & 1) << 2) | (((col >> 1) & 1) << 1))) & 3 };
}
for (const f of process.argv.slice(2).map(Number)) {
  run.to(f);
  const lv = m.ram[0x2c0];
  const l = level(lv);
  const cam = (m.ram[0x203] << 8) | m.ram[0x202];
  const planeX = m.lineX[120];
  const planeY = (((m.lineY[120] - 120) % 480) + 480) % 480;
  const x = cam + ((((planeX - cam) % 512) + 512 + 256) % 512) - 256;
  const sy = planeY >= 240 ? planeY - 480 : planeY;
  const out: string[] = [];
  let drop = 0;
  for (const c of [{ down: 0 }, ...changesOf(lv)]) {
    drop += c.down;
    for (const dy of [-16, -8, 0, 8, 16]) {
      const y = drop + sy + dy;
      let n = 0;
      let all = 0;
      for (let ty = Math.max(0, Math.ceil(y / 8)); ty < l.height / 8 && ty * 8 - y + 8 <= 207; ty++) {
        for (let tx = Math.max(0, Math.ceil(x / 8)); tx < l.width / 8 && tx * 8 - x + 8 <= 256; tx++) {
          const want = tileAt(l, tx, ty);
          if (!want) continue;
          all++;
          const p = shownAt(tx * 8 - x + 4, ty * 8 - y + 4);
          if (p.tile !== want.tile || p.palette !== want.palette) n++;
        }
      }
      out.push(`${drop}${dy ? (dy > 0 ? '+' : '') + dy : ''}:${n}/${all}`);
    }
  }
  console.log(`frame ${f} lvl ${lv} cam ${cam},${m.ram[0x74]} $0241=${m.ram[0x241]} plane ${planeX},${planeY} x ${x}: ${out.join(' ')}`);
  console.log(`   lines 0,60,120,180,206: ${[0, 60, 120, 180, 206].map((k) => `${m.lineX[k]},${m.lineY[k] - k}`).join(' ')}`);
}
