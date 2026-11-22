/**
 * Sprite 0's rows against the background, line by line, at a movie frame's end (after run.to(f)
 * the PPU holds that frame's picture): sprite bits, background opacity under them.
 *   node --experimental-strip-types --no-warnings src/experiments/sprite0-rows.ts <frame>
 */
import { runAt } from '../state-cache.ts';

const run = runAt(Number(process.argv[2]));
const p = run.m.ppu as unknown as { oam: Uint8Array; ctrl: number; mask: number; indices: Uint8Array; palette: Uint8Array; spriteRow(t: number, r: number, tall: boolean): [number, number] };
const [y, tile, attr, sx] = p.oam;
console.log(`sprite 0: y ${y} tile ${tile.toString(16)} attr ${attr.toString(16)} x ${sx} mask ${p.mask.toString(16)} ctrl ${p.ctrl.toString(16)}`);
for (let r = 0; r < 8; r++) {
  const [lo, hi] = p.spriteRow(tile, attr & 0x80 ? 7 - r : r, false);
  const line = y + 1 + r;
  const bg = [...Array(8)].map((_, c) => (p.indices[line * 256 + sx + c] !== p.palette[0] ? '#' : '.')).join('');
  console.log(`line ${line}: sprite ${(lo | hi).toString(2).padStart(8, '0')} bg ${bg}`);
}
