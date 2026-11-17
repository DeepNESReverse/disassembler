/**
 * What a kind does, seen in the run: from the first frame a slot holds the kind (`$B8,X`) with its
 * place on the screen, a 128 × 96 piece of the picture round the slot every `step` frames, eight in
 * a row, the slot boxed (x less the camera, top `$91` + `$31` - 8: src/objects-table.ts) →
 * runs/kind-frames/<kind>.png.
 *   node --experimental-strip-types --no-warnings src/experiments/kind-frames.ts <kind hex> [step] [nth]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const kind = parseInt(process.argv[2], 16);
const step = Number(process.argv[3] ?? 12);
const nth = Number(process.argv[4] ?? 0);
const run = new Run();
const m = run.m;
const W = 128;
const H = 96;
const N = 8;
const out = new Array(W * N * H).fill(0);
let found = 0;
let shots = 0;
let slot = -1;
for (let f = 800; f < run.pads.length && shots < N; f++) {
  run.to(f);
  const r = m.ram;
  const camera = ((r[0x84] << 8) | r[0x77]) - r[0x15];
  if (slot < 0) {
    for (let s = 1; s < 13; s++) {
      const sx = ((r[0x84 + s] << 8) | r[0x77 + s]) - camera;
      if (r[0x50 + s] && r[0xb8 + s] === kind && sx > 32 && sx < 224) {
        if (found++ === nth) slot = s;
        break;
      }
    }
    if (slot < 0) continue;
    console.log(`slot ${slot} from frame ${f}`);
  }
  if ((f - 0) % step) continue;
  const sx = ((r[0x84 + slot] << 8) | r[0x77 + slot]) - camera;
  const sy = r[0x91 + slot] + r[0x31] - 8;
  const pic = m.ppu.pixels;
  const x0 = Math.max(0, Math.min(256 - W, sx - W / 2 + 8));
  const y0 = Math.max(0, Math.min(240 - H, sy - H / 2 + 8));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let c = pic[(y0 + y) * WIDTH + x0 + x] & 0xffffff;
      const bx = x + x0 - sx;
      const by = y + y0 - sy;
      if ((bx === 0 || bx === 16) && by >= 0 && by <= 16) c = 0xff00ff;
      out[y * W * N + shots * W + x] = c;
    }
  console.log(`frame ${f}: kind ${r[0xb8 + slot].toString(16)} $50 ${r[0x50 + slot].toString(16)} x ${sx} y ${sy} picture ${r[0x5d + slot].toString(16)}`);
  shots++;
}
mkdirSync('runs/kind-frames', { recursive: true });
writeFileSync(`runs/kind-frames/${kind.toString(16)}.png`, encodePng(out, W * N, H, 3));
