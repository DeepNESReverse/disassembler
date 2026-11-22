/**
 * The palette the PPU shows for each block against the block's `$BEE0` byte and its place in the
 * macro (left/right, top/bottom): the attribute's rule (STATUS §4).
 *   node --experimental-strip-types --no-warnings src/experiments/attr-probe.ts <frame> …
 */
import { Run } from '../run.ts';
import { tileAt, zone, banked, ZONES } from '../level.ts';
import { cameraOf } from '../camera.ts';

const frames = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
const seen = new Map<string, Map<number, number>>();
for (const f of frames) {
  run.to(f);
  const z = m.ram[0x31];
  if (z >= ZONES) continue;
  const zn = zone(z);
  const cam = cameraOf(m, zn)!;
  for (let sy = 4; sy < 236; sy += 8)
    for (let sx = 4; sx < 252; sx += 8) {
      const px = (m.lineX[sy] + sx) & 511;
      const py = m.lineY[sy] % 480;
      const n = (px >> 8) | (py >= 240 ? 2 : 0);
      const col = (px & 255) >> 3;
      const row = (py % 240) >> 3;
      const attr = ppu.vram[ppu.bank(n) + 0x3c0 + (row >> 2) * 8 + (col >> 2)];
      const pal = (attr >> ((((row >> 1) & 1) << 2) | (((col >> 1) & 1) << 1))) & 3;
      const wx = (cam.x + sx) >> 3;
      const wy = (cam.y + sy) >> 3;
      const t = tileAt(zn, wx, wy);
      if (!t) continue;
      const b = banked(zn.set, 0xbee0 + t.block);
      const k = `set ${zn.set} attr ${b.toString(16).padStart(2, '0')} ${(wx >> 1) & 1 ? 'R' : 'L'}${(wy >> 1) & 1 ? 'B' : 'T'}`;
      if (!seen.has(k)) seen.set(k, new Map());
      seen.get(k)!.set(pal, (seen.get(k)!.get(pal) ?? 0) + 1);
    }
}
for (const [k, v] of [...seen].sort()) console.log(k, [...v].map(([p, c]) => `${p}×${c}`).join(' '));
