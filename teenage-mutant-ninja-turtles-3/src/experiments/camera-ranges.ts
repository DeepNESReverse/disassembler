/**
 * The camera's range per area over the FCEUX capture: x (`$0762:$0761`) and the screen row and y
 * (`$0764`, `$0763`), beside the header's grid (level.ts): an area whose camera leaves its grid
 * reads screens past the header's count (STATUS §4).
 *   node --experimental-strip-types --no-warnings src/experiments/camera-ranges.ts
 */
import { readCapture } from '../capture.ts';
import { area } from '../level.ts';

const r = new Map<number, { x0: number; x1: number; row1: number; y1: number }>();
for (const c of readCapture()) {
  const n = c.ram[0x58];
  if (n > 14 || c.frame < 500) continue;
  const x = c.ram[0x761] | (c.ram[0x762] << 8);
  const row = c.ram[0x764];
  const v = r.get(n) ?? { x0: Infinity, x1: -1, row1: -1, y1: -1 };
  v.x0 = Math.min(v.x0, x);
  v.x1 = Math.max(v.x1, x);
  if (row > v.row1 || (row === v.row1 && c.ram[0x763] > v.y1)) (v.row1 = row), (v.y1 = c.ram[0x763]);
  r.set(n, v);
}
for (const [n, v] of [...r].sort((p, q) => p[0] - q[0])) {
  const a = area(n);
  console.log(`area ${n}: camera x ${v.x0}-${v.x1}, lowest row ${v.row1} y ${v.y1}; grid ${a.columns} × ${a.rows}`);
}
