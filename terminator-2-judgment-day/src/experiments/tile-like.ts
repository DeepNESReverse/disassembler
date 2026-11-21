// The tiles of the given banks most like a given one (by opaque pixels: same - different), best first.
//   node --experimental-strip-types --no-warnings src/experiments/tile-like.ts <bank:tile> <banks> [n]
import { romFile } from '../rom.ts';
const rom = romFile(); const chr = 16 + rom[4] * 16384;
const tile = (b: number, t: number) => rom.subarray(chr + b * 1024 + t * 16, chr + b * 1024 + t * 16 + 16);
const px = (d: Uint8Array) => Array.from({ length: 64 }, (_, i) => { const y = i >> 3, x = i & 7; return ((d[y] >> (7 - x)) & 1) | (((d[y + 8] >> (7 - x)) & 1) << 1); });
const text = (p: number[]) => Array.from({ length: 8 }, (_, y) => p.slice(y * 8, y * 8 + 8).map((v) => '.123'[v]).join(''));
const [wb, wt] = process.argv[2].split(':').map((v) => parseInt(v, 16));
const want = px(tile(wb, wt));
const n = Number(process.argv[4] ?? 4);
for (const b of process.argv[3].split(',').map((v) => parseInt(v, 16))) {
  const scored = Array.from({ length: 64 }, (_, t) => {
    const p = px(tile(b, t)); let s = 0;
    for (let i = 0; i < 64; i++) { const a = want[i] > 0, c = p[i] > 0; if (a && c) s += 2; else if (a !== c) s -= 1; }
    return { t, s, p };
  }).sort((x, y) => y.s - x.s).slice(0, n);
  console.log(`bank ${b.toString(16)}: ` + scored.map((x) => `${x.t.toString(16)}(${x.s})`).join(' '));
  const rows = scored.map((x) => text(x.p));
  for (let y = 0; y < 8; y++) console.log('  ' + rows.map((r) => r[y]).join('  '));
}
