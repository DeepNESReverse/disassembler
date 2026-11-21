/**
 * §39: every boss frame drawn in slot 0 in the bar (R3-R5 = 7B 7C 7D, base $40), one 64x64 cell each, with the
 * list tiles each frame uses (relative to the base: 00-3F = 7B, 40-7F = 7C, 80-BF = 7D) -> runs/boss-all-frames.png.
 *   node --experimental-strip-types --no-warnings src/experiments/boss-all-frames.ts [from-to] [run frame]
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { WIDTH, TRANSPARENT } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const [lo, hi] = (process.argv[2] ?? '80-af').split('-').map((s) => parseInt(s, 16));
const at = Number(process.argv[3] ?? 8600);
const run = new Run();
const m = run.m;
const r = m.ram;
let force = -1;
m.hooks.exec = (pc) => {
  if (force < 0 || m.cpu.x !== 0 || m.peek(0x80c6) !== 0xa0 || m.peek(0x80c8) !== 0xb1) return;
  if (pc === 0x80c6) { const p = 0x8807 + 4 * force; r[0x89] = p & 255; r[0x8a] = p >> 8; }
  else if (pc === 0x80ef) r[0x8c] = 0x40;
};
run.to(at);
const w = (a: number) => r[a] | (r[a + 1] << 8);
const C = 64, cells: Uint32Array[] = [], lines: string[] = [];
const snap = run.m.ram.slice();
for (let f = lo; f <= hi; f++) {
  force = f;
  const cx = w(0xc4) + 16 + 70; r[0x427] = cx & 255; r[0x428] = cx >> 8; // slot 0 away from the real boss
  run.to(run.frame + 1);
  const sx = w(0x427) - (w(0xc4) + 16), sy = w(0x447) - w(0xc6);
  const px = new Uint32Array(C * C);
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    const X = sx - 32 + x, Y = sy - 56 + y;
    const v = X >= 0 && X < 256 && Y >= 0 && Y < 240 ? m.ppu.sprites[Y * WIDTH + X] : TRANSPARENT;
    px[y * C + x] = v === TRANSPARENT ? 0x303030 : v;
  }
  cells.push(px);
  const tiles = new Set<number>();
  const rows = new Map<number, [number, number]>(); // bank -> top and bottom y of its sprites
  for (let i = 0; i < 256; i += 4) {
    const y = r[0x200 + i], x = r[0x203 + i];
    if (y < 0xef && Math.abs(x - sx) < 32 && y > sy - 64 && y < sy + 8) {
      const t = (r[0x201 + i] - 0x40) & 255;
      tiles.add(t);
      const k = t >> 6, v = rows.get(k);
      rows.set(k, v ? [Math.min(v[0], y), Math.max(v[1], y)] : [y, y]);
    }
  }
  const t = [...tiles].sort((a, b) => a - b);
  const banks = [...new Set(t.map((v) => ['7B', '7C', '7D', '??'][v >> 6]))].join('+');
  const ys = [...rows].sort((p, q) => p[0] - q[0]).map(([k, [a0, b0]]) => `${['7B', '7C', '7D', '??'][k]} y${a0 - sy}..${b0 - sy}`).join(' ');
  lines.push(`${f.toString(16).padStart(3, '0')} ${banks.padEnd(9)} ${ys.padEnd(34)} ${t.map((v) => v.toString(16).padStart(2, '0')).join(' ')}`);
}
void snap;
const cols = 8, rows = Math.ceil(cells.length / cols), out = new Uint32Array(cols * C * rows * C);
cells.forEach((t, i) => {
  const ox = (i % cols) * C, oy = Math.floor(i / cols) * C;
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) out[(oy + y) * cols * C + ox + x] = t[y * C + x];
});
writeFileSync('runs/boss-all-frames.png', encodePng(out, cols * C, rows * C, 3));
writeFileSync('runs/boss-all-frames.txt', lines.join('\n') + '\n');
console.log(lines.join('\n'));
