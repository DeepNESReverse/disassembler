/**
 * The kinds that never lay a sprite of their own (STATUS §22): where they are on the screen, a frame
 * well inside it, cut 96 × 96 round their place with a cross on it -> runs/unseen/<kind>-<frame>.png,
 * to see whether something is drawn there (in the background) or nothing (a trigger).
 *   node --experimental-strip-types --no-warnings src/experiments/unseen-kinds.ts <kind hex,…>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const want = (process.argv[2] ?? '0e,18,1b,20,26,29,30,31,33,35,36,38,39').split(',').map((h) => parseInt(h, 16));
const run = new Run();
const m = run.m;
mkdirSync('runs/unseen', { recursive: true });
const done = new Map<number, number>();
const w = (a: number) => m.ram[a] | (m.ram[a + 1] << 8);
for (let f = 1100; f <= run.pads.length && done.size < want.length * 2; f++) {
  run.to(f);
  const cx = w(0xc4) + (m.ram[0xd1] === 4 ? 40 : 16), cy = w(0xc6);
  for (let s = 2; s < 0x20; s += 2) {
    const k = m.ram[0x547 + s];
    if (!want.includes(k) || (done.get(k) ?? 0) >= 2) continue;
    const sx = w(0x427 + s) - cx, sy = w(0x447 + s) - cy;
    if (sx < 48 || sx > 208 || sy < 48 || sy > 180) continue;
    // Two frames a kind, 60 apart.
    if (done.has(k) && f - (done.get(k + 0x100) ?? 0) < 60) continue;
    done.set(k, (done.get(k) ?? 0) + 1);
    done.set(k + 0x100, f);
    const S = 96, px = new Uint32Array(S * S);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const X = sx - 48 + x, Y = sy - 48 + y;
        const cross = (x === 48 && Math.abs(y - 48) < 4) || (y === 48 && Math.abs(x - 48) < 4);
        px[y * S + x] = cross ? 0xff00ffff : X >= 0 && X < 256 && Y >= 0 && Y < 240 ? m.ppu.pixels[Y * WIDTH + X] : 0;
      }
    }
    writeFileSync(`runs/unseen/${k.toString(16)}-${f}.png`, encodePng(px, S, S, 3));
    console.log(`$${k.toString(16)} frame ${f} slot ${s.toString(16)} at ${sx},${sy} hp ${m.ram[0x4e7 + s]} state ${m.ram[0x5a8 + s].toString(16)} $D1 ${m.ram[0xd1]}`);
  }
}
