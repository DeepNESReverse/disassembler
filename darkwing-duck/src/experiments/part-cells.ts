/**
 * Which grid cells the camera shows in each part of the run: the FCEUX capture's camera
 * (`$13:$10` across, `$19` × 240 + `$16` down) while the game plays (`$40` = 4), the part being the
 * last header `$D903` loaded (runs/header-loads.txt, src/experiments/header-loads.ts). A cell counts
 * when at least 64 × 64 px of it are in view.
 *   node --experimental-strip-types --no-warnings src/experiments/part-cells.ts
 */
import { readFileSync } from 'node:fs';
import { readCapture } from '../capture.ts';
import { area } from '../level.ts';

const loads = readFileSync('runs/header-loads.txt', 'utf8')
  .trim()
  .split('\n')
  .map((l) => {
    const m = /frame (\d+): header \$([0-9a-f]+)/.exec(l)!;
    return { frame: Number(m[1]), header: parseInt(m[2], 16) };
  });
const parts = new Map<string, { header: number; from: number; cells: Map<number, number> }>();
let li = -1;
for (const c of readCapture()) {
  while (li + 1 < loads.length && loads[li + 1].frame <= c.frame) li++;
  if (li < 0 || c.ram[0x40] !== 4) continue;
  const { header, frame } = loads[li];
  const key = `${frame}`;
  if (!parts.has(key)) parts.set(key, { header, from: frame, cells: new Map() });
  const p = parts.get(key)!;
  const x = c.ram[0x13] * 256 + c.ram[0x10];
  const y = c.ram[0x19] * 240 + c.ram[0x16];
  for (let cy = Math.floor(y / 240); cy * 240 < y + 240; cy++)
    for (let cx = Math.floor(x / 256); cx * 256 < x + 256; cx++) {
      const w = Math.min(x + 256, cx * 256 + 256) - Math.max(x, cx * 256);
      const h = Math.min(y + 240, cy * 240 + 240) - Math.max(y, cy * 240);
      if (w < 64 || h < 64 || cx > 7 || cy > 7) continue;
      const cell = cy * 8 + cx;
      p.cells.set(cell, (p.cells.get(cell) ?? 0) + 1);
    }
}
for (const p of parts.values()) {
  const a = area(p.header);
  const cells = [...p.cells.keys()].sort((m, n) => m - n);
  const empty = cells.filter((c) => a.cells[c] < 0);
  console.log(
    `part from ${p.from} header $${p.header.toString(16)} grid $${a.grid.toString(16)} start ${a.startCol},${a.startRow}: cells ${cells.map((c) => `${c & 7},${c >> 3}`).join(' ')}${empty.length ? `  EMPTY ${empty.map((c) => `${c & 7},${c >> 3}`).join(' ')}` : ''}`,
  );
}
