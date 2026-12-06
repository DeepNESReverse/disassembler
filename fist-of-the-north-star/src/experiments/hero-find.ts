/**
 * Cells that keep a fixed offset from the hero's sprites (OAM: the least x, the greatest y) over
 * frames where the hero walks alone and the camera stands still (stage 1's start, 195-235).
 *   node --experimental-strip-types --no-warnings src/experiments/hero-find.ts <frame> …
 */
import { Run } from '../../libs/kit/src/run.ts';
const frames = process.argv.slice(2).map(Number);
const run = new Run();
const snaps: { ram: Uint8Array; ox: number; oy: number }[] = [];
for (const f of frames) {
  run.to(f);
  const r = run.m.ram;
  const oam = Array.from({ length: 64 }, (_, i) => [r[0x700 + i * 4], r[0x703 + i * 4]]).filter(([y]) => y < 240);
  snaps.push({ ram: r.slice(0, 0x800), ox: Math.min(...oam.map(([, x]) => x)), oy: Math.max(...oam.map(([y]) => y)) });
}
for (let a = 0; a < 0x800; a++) {
  const vals = snaps.map((s) => s.ram[a]);
  if (vals.every((v) => v === vals[0])) continue;
  const dx = snaps.map((s) => s.ram[a] - s.ox);
  const dy = snaps.map((s) => s.ram[a] - s.oy);
  if (dx.every((d) => d === dx[0])) console.log(`$${a.toString(16)} = oam min x + ${dx[0]} (${vals.join(',')})`);
  if (dy.every((d) => d === dy[0])) console.log(`$${a.toString(16)} = oam max y + ${dy[0]} (${vals.join(',')})`);
}
