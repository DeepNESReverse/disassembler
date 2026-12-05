/**
 * The city map as the game draws it (area $80 = 08, entered from $94B9 when a street is cleared;
 * the column engine $CB62 from the level header $BB80 of area 08: block map $B2/$B3 = $F83B, PRG
 * 1F83B, 6×8 blocks of 32 px), taken from the TAS on this NES at frame 2600 — runs/citymap.png —
 * and the same picture with every area's "YOU ARE HERE" point ($A150, table $A1A6 in PRG 12000:
 * [x, y] in screen pixels, $FF = from the hero's x/8) laid over it — runs/citymap-areas.png:
 * streets/avenues/sewers as lines over their whole length (hero x 0 … ($12+1)*256), the others as a
 * box with the area id in hex.
 *   node --experimental-strip-types --no-warnings src/experiments/citymap.ts [frame 2600]
 */
import { writeFileSync } from 'node:fs';
import { Run } from '../../libs/kit/src/run.ts';
import { encodePng } from '../../libs/nes/src/png.ts';
import { marker, kind, pages } from './area-exits.ts';

const f = Number(process.argv[2] ?? 2600);
const run = new Run();
run.to(f);
if (run.m.ram[0x80] !== 8) console.warn(`frame ${f}: $80 = ${run.m.ram[0x80].toString(16)}, not the map`);
const base = run.m.ppu.pixels.slice();
writeFileSync('runs/citymap.png', encodePng(base, 256, 240, 2));

const S = 3; // scale
const W = 256 * S, H = 240 * S;
const img = new Uint32Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) img[y * W + x] = base[Math.floor(y / S) * 256 + Math.floor(x / S)];
const put = (x: number, y: number, c: number) => { if (x >= 0 && y >= 0 && x < W && y < H) img[y * W + x] = c; };
// 3×5 hex digits
const G: Record<string, string> = {
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
  5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111',
  A: '111101111101101', B: '110101110101110', C: '111100100100111', D: '110101101101110', E: '111100111100111', F: '111100111100100',
};
const text = (x: number, y: number, s: string, c: number) => {
  [...s].forEach((ch, i) => {
    const g = G[ch];
    for (let r = 0; r < 5; r++) for (let q = 0; q < 3; q++) if (g[r * 3 + q] === '1')
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) put(x + (i * 4 + q) * 2 + a, y + r * 2 + b, c);
  });
};
const colours = [0xffff00, 0x00ff00, 0xff8000, 0x00ffff];
for (let a = 0; a < 70; a++) {
  const [mx, my] = marker(a);
  if (!mx && !my) continue;
  const len = (pages(a) + 1) * 256 / 8; // hero x/8 over the area
  const id = a.toString(16).toUpperCase().padStart(2, '0');
  if (mx === 0xff || my === 0xff) {
    const c = kind(a) === 1 ? 0xff00ff : 0xffff00;
    const off = kind(a) === 1 ? 1 : 0; // sewer lines drawn one pixel aside
    for (let t = 0; t < len; t++) {
      const x = mx === 0xff ? t + (a === 0x38 || a === 0x39 ? 0x60 : 0x20) : mx;
      const y = my === 0xff ? 0xb8 - t : my;
      for (let k = 0; k < S; k++) put(x * S + k + (my === 0xff ? off * S : 0), y * S + (mx === 0xff ? off * S : 0) + k, c);
    }
    const [lx, ly] = mx === 0xff ? [(0x20 + (a === 0x38 ? 0x40 : 0)) * S, my * S + (off ? 6 : -12)] : [mx * S + (off ? 6 : -26), 0xb8 * S - 20];
    text(lx, ly, id, c);
  } else {
    const c = colours[kind(a) % 4];
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (Math.abs(i) === 3 || Math.abs(j) === 3) put(mx * S + i, my * S + j, c);
    text(mx * S + 5, my * S - 4 + ((a * 7) % 3) * 4, id, c);
  }
}
writeFileSync('runs/citymap-areas.png', encodePng(img, W, H, 1));
console.log('runs/citymap.png (frame', f + ', ×2), runs/citymap-areas.png (×3)');
