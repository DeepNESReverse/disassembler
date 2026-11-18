/**
 * How the escalator's picture moves (STATUS §11): at each change of the field's nametable while the
 * camera stands at 2 304, the shift (dx, dy in tiles, -4..4) that best carries the picture before onto
 * the picture after, over the cells that change (rows 7-29), and how many of them it explains.
 *   node --experimental-strip-types --no-warnings src/experiments/escalator-shift.ts [from 85100] [to 86260]
 */
import { Run } from '../run.ts';

const [from = 85100, to = 86260] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
run.to(from - 1);
let prev = ppu.vram.slice(ppu.bank(1), ppu.bank(1) + 0x3c0);
let last = from;
const tally = new Map<string, number>();
for (let f = from; f <= to; f++) {
  run.to(f);
  const nt = ppu.vram.slice(ppu.bank(1), ppu.bank(1) + 0x3c0);
  const diff: number[] = [];
  for (let i = 7 * 32; i < 30 * 32; i++) if (nt[i] !== prev[i]) diff.push(i);
  if (diff.length > 8) {
    let best = { dx: 0, dy: 0, ok: -1 };
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        let ok = 0;
        for (const i of diff) {
          const r = (i >> 5) - dy;
          const c = (i & 31) - dx;
          if (r < 7 || r > 29 || c < 0 || c > 31) continue;
          if (prev[r * 32 + c] === nt[i]) ok++;
        }
        if (ok > best.ok) best = { dx, dy, ok };
      }
    }
    const k = `${best.dx},${best.dy}`;
    tally.set(k, (tally.get(k) ?? 0) + 1);
    if (process.env.ALL) console.log(`${f} (+${f - last}): ${diff.length} cells, shift ${k} explains ${best.ok}`);
    last = f;
    prev = nt;
  } else if (diff.length) prev = nt;
}
console.log([...tally].sort((a, b) => b[1] - a[1]).map(([k, n]) => `shift ${k} ×${n}`).join(', '));
