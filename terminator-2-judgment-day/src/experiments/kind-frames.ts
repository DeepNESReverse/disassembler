/**
 * The frames the objects table took each kind's picture from (runs/kinds-raw.json), whole, with a
 * box round the kind's slots -> runs/kind-frames/<kind>-<frame>.png: what a kind is, seen in place.
 *   node --experimental-strip-types --no-warnings src/experiments/kind-frames.ts <kind hex,…>
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const raw = JSON.parse(readFileSync('runs/kinds-raw.json', 'utf8')) as { kind: number; frame?: number }[];
const want = process.argv[2].split(',').map((h) => parseInt(h, 16));
const jobs = raw.filter((k) => want.includes(k.kind) && k.frame).sort((a, b) => a.frame! - b.frame!);
const run = new Run();
const m = run.m;
mkdirSync('runs/kind-frames', { recursive: true });
const w = (a: number) => m.ram[a] | (m.ram[a + 1] << 8);
for (const j of jobs) {
  run.to(j.frame! - 1);
  const px = Uint32Array.from(m.ppu.pixels.subarray(0, WIDTH * 240));
  const cx = w(0xc4) + 16, cy = w(0xc6);
  for (let s = 2; s < 0x20; s += 2) {
    if (m.ram[0x547 + s] !== j.kind) continue;
    const sx = w(0x427 + s) - cx, sy = w(0x447 + s) - cy;
    for (let d = -6; d <= 6; d++) {
      for (const [x, y] of [[sx + d, sy], [sx, sy + d]]) if (x >= 0 && x < 256 && y >= 0 && y < 240) px[y * WIDTH + x] = 0xff00ffff;
    }
  }
  writeFileSync(`runs/kind-frames/${j.kind.toString(16)}-${j.frame}.png`, encodePng(px, 256, 240, 1));
}
console.log(jobs.map((j) => `${j.kind.toString(16)}@${j.frame}`).join(' '));
