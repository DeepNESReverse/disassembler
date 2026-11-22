/**
 * The background palettes the PPU holds ($3F00-$3F0F) on frames of the run in play, per level and
 * per room under the camera: does a level keep its start palette ($DA34 + 16 L)?
 *   node --experimental-strip-types --no-warnings src/experiments/bg-palettes.ts [step 10]
 */
import { Run } from '../run.ts';
import { fixed, inPlay, level, LEVEL_NAMES } from '../level.ts';
import { cameraOf } from '../camera.ts';

const step = Number(process.argv[2] ?? 10);
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { palette: Uint8Array };
const h = (v: number) => v.toString(16).padStart(2, '0');
const seen = new Map<string, number>();
for (let f = 100; f < run.pads.length; f += step) {
  run.to(f);
  if (!inPlay(m.ram) || (m.lineMask[120] & 0x08) === 0) continue;
  const l = m.ram[0xf6];
  const lv = level(l);
  const pal = [...ppu.palette.subarray(0, 16)].map((v, i) => (i & 3 ? v : ppu.palette[0])).map(h).join('');
  const start = Array.from({ length: 16 }, (_, i) => fixed(0xda34 + 16 * l + (i & 3 ? i : 0))).map(h).join('');
  const c = cameraOf(m, lv);
  const cell = Math.floor((c.y + 140) / 240) * lv.cols + Math.floor((c.x + 128) / 256);
  const k = `${LEVEL_NAMES[l]} room ${h(lv.grid[cell] & 0xff)} ${pal === start ? 'start' : pal}`;
  if (!seen.has(k)) console.log(`f${f} ${k}`);
  seen.set(k, (seen.get(k) ?? 0) + 1);
}
