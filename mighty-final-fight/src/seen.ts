/**
 * What the run shows of each part (STATUS §5): on every frame in play (camera.ts `inField`), the
 * tile columns under the camera's 256 px are marked seen (the field is never scrolled in y: a column
 * seen is seen whole). → out/levels/seen.json: per part its width in tiles and a string of 0/1.
 *   node --experimental-strip-types --no-warnings src/seen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from './run.ts';
import { partOf } from './level.ts';
import { cameraOf, inField } from './camera.ts';

export interface Seen {
  part: number;
  cols: number;
  mask: string;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const run = new Run();
  const end = run.pads.length - 1;
  const masks = new Map<number, Uint8Array>();
  for (let f = 480; f <= end; f++) {
    run.to(f);
    const m = run.m;
    if (!inField(m)) continue;
    const n = m.ram[0x67];
    const cols = partOf(n).screens.length * 32;
    if (!masks.has(n)) masks.set(n, new Uint8Array(cols));
    const mask = masks.get(n)!;
    const cx = cameraOf(m);
    // The left 8 px are hidden (PPUMASK bit 1 clear): the first column shown is camera + 8.
    for (let x = 8; x < 256; x += 4) {
      const tx = (cx + x) >> 3;
      if (tx >= 0 && tx < cols) mask[tx] = 1;
    }
  }
  const out: Seen[] = [];
  for (const [part, mask] of [...masks].sort((p, q) => p[0] - q[0])) {
    out.push({ part, cols: mask.length, mask: [...mask].join('') });
    const first = mask.indexOf(1);
    const last = mask.lastIndexOf(1);
    console.log(`part ${part}: ${mask.length} columns, seen ${first}-${last}, ${mask.reduce((s, v) => s + v, 0)} seen`);
  }
  mkdirSync('out/levels', { recursive: true });
  writeFileSync('out/levels/seen.json', JSON.stringify(out));
}
