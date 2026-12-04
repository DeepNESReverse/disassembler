// Which RAM cells are the camera? Over an area's frames (default area 1, 500-1230), the cells whose
// value equals the field's x scroll on line 120 (low 8 bits) on most frames, and the cells that
// step by one exactly when that scroll wraps past 255 (a high byte).
//   node --experimental-strip-types --no-warnings src/experiments/camera-cells.ts [from] [to]
import { Run } from '../run.ts';

const from = Number(process.argv[2] ?? 500), to = Number(process.argv[3] ?? 1230);
const run = new Run();
const m = run.m;
const hits = new Uint32Array(0x800);
let n = 0;
const ramAt: Uint8Array[] = [];
const xs: number[] = [];
for (let f = from; f <= to; f++) {
  run.to(f);
  const x = m.lineX[120] & 0xff;
  for (let a = 0; a < 0x800; a++) if (m.ram[a] === x) hits[a]++;
  ramAt.push(m.ram.slice());
  xs.push(m.lineX[120]);
  n++;
}
const best = [...hits.keys()].filter((a) => hits[a] > n * 0.8).map((a) => `$${a.toString(16).padStart(4, '0')} ${hits[a]}/${n}`);
console.log(`low byte = scroll x on line 120: ${best.join(', ')}`);
// High byte: a cell that changes by ±1 when the scroll's low byte wraps.
const wraps: number[] = [];
for (let i = 1; i < xs.length; i++) if (Math.abs((xs[i] & 0xff) - (xs[i - 1] & 0xff)) > 128) wraps.push(i);
const highs: string[] = [];
for (let a = 0; a < 0x800; a++) {
  let ok = 0;
  for (const i of wraps) if (Math.abs(ramAt[i][a] - ramAt[i - 1][a]) === 1) ok++;
  let still = 0;
  for (let i = 1; i < xs.length; i++) if (!wraps.includes(i) && ramAt[i][a] === ramAt[i - 1][a]) still++;
  if (wraps.length && ok === wraps.length && still > (xs.length - wraps.length) * 0.95) highs.push(`$${a.toString(16).padStart(4, '0')}`);
}
console.log(`${wraps.length} wraps; high-byte candidates: ${highs.join(' ')}`);
