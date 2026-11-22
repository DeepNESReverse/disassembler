/**
 * Per part of the game (`$67`), on the FCEUX capture: the values the camera's screen `$2D`, the column
 * cursor's screen `$29`, the header's last screen `$2C` and flags `$2A`, and the camera's x took.
 *   node --experimental-strip-types --no-warnings src/experiments/part-ranges.ts
 */
import { readCapture } from '../capture.ts';

type R = { frames: number; cells: Map<number, Set<number>>; xmin: number; xmax: number };
const parts = new Map<number, R>();
const cells = [0x2d, 0x29, 0x2c, 0x2a, 0x22, 0xe8, 0xe9];
for (const c of readCapture()) {
  const p = c.ram[0x67];
  if (p === 0xff) continue;
  if (!parts.has(p)) parts.set(p, { frames: 0, cells: new Map(cells.map((a) => [a, new Set()])), xmin: 1e9, xmax: -1 });
  const r = parts.get(p)!;
  r.frames++;
  for (const a of cells) r.cells.get(a)!.add(c.ram[a]);
  const x = c.ram[0x2d] * 256 + c.ram[0xfc];
  r.xmin = Math.min(r.xmin, x);
  r.xmax = Math.max(r.xmax, x);
}
const hx = (s: Set<number>) => [...s].sort((a, b) => a - b).map((v) => v.toString(16)).join(',');
for (const [p, r] of parts) {
  console.log(`part ${p}: ${r.frames} frames, x ${r.xmin}-${r.xmax}; ` + cells.map((a) => `$${a.toString(16)} ${hx(r.cells.get(a)!)}`).join('; '));
}
