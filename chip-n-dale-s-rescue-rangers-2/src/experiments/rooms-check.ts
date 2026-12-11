/**
 * The parts' screens (src/compose.ts `cellsOf`, from the camera's own scroll tests) against the run:
 * every frame the game plays a part (`$40` = 4, the last `$D903` header), the grid cells the FCEUX
 * capture's camera shows at least 16 × 16 px of must be the part's. Boss parts are their start cell;
 * their camera is the fight's, so they are only counted.
 *   node --experimental-strip-types --no-warnings src/experiments/rooms-check.ts
 */
import { readCapture } from '../capture.ts';
import { headerLoads, isPlayArea } from '../looks.ts';
import { area } from '../level.ts';
import { cellsOf, isBoss } from '../compose.ts';

const loads = headerLoads();
const stats = new Map<number, { frames: number; off: number; cells: Set<number>; outside: Map<number, number> }>();
let li = -1;
for (const c of readCapture()) {
  while (li + 1 < loads.length && loads[li + 1].frame <= c.frame) li++;
  if (li < 0 || c.ram[0x40] !== 4 || !isPlayArea(loads[li].header)) continue;
  const h = loads[li].header;
  const a = area(h);
  const mine = new Set(cellsOf(a));
  if (!stats.has(h)) stats.set(h, { frames: 0, off: 0, cells: new Set(), outside: new Map() });
  const s = stats.get(h)!;
  s.frames++;
  const x = c.ram[0x13] * 256 + c.ram[0x10];
  const y = c.ram[0x19] * 240 + c.ram[0x16];
  let off = false;
  for (let cy = Math.floor(y / 240); cy * 240 < y + 240 && cy < 8; cy++)
    for (let cx = Math.floor(x / 256); cx * 256 < x + 256 && cx < 8; cx++) {
      const w = Math.min(x + 256, cx * 256 + 256) - Math.max(x, cx * 256);
      const hh = Math.min(y + 240, cy * 240 + 240) - Math.max(y, cy * 240);
      if (w < 16 || hh < 16) continue;
      const cell = cy * 8 + cx;
      s.cells.add(cell);
      if (!mine.has(cell)) {
        off = true;
        s.outside.set(cell, (s.outside.get(cell) ?? c.frame));
      }
    }
  if (off) s.off++;
}
for (const [h, s] of stats) {
  const a = area(h);
  const mine = cellsOf(a);
  const unseen = mine.filter((c) => !s.cells.has(c));
  const outside = [...s.outside].map(([cell, f]) => `${cell} (first f${f})`).join(', ');
  console.log(`$${h.toString(16)}${isBoss(a) ? ' boss' : ''}: ${s.frames} frames, ${s.off} with a cell not the part's${outside ? ': ' + outside : ''}; part's cells ${mine.length}, never shown ${unseen.length ? unseen.join(' ') : '-'}`);
}
