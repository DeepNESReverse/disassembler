/**
 * The world map's places (STATUS §9): from the map after Niagara (movie frame 8 420), the dialog
 * pressed through, then a direction pressed n times; the title box's text read off the nametable
 * (row 2, the game's letters, STATUS §12) and the cells that change.
 *   node --experimental-strip-types --no-warnings src/experiments/map-cursor.ts [frame]
 */
import { Run } from '../run.ts';

const F = Number(process.argv[2] ?? 8420);
const LETTERS: Record<number, string> = { 0x60: ' ', 0x27: '.', 0x00: "'" };
'ABCDEFGHIJKLMNOPRSTUVWY'.split('').forEach((c, i) => {
  LETTERS[[0x59, 0x5b, 0x5d, 0x75, 0x5f, 0x76, 0x62, 0x64, 0x66, 0x77, 0x78, 0x68, 0x6a, 0x79, 0x6c, 0x6e, 0x58, 0x61, 0x63, 0x65, 0x67, 0x5a, 0x7c][i]] = c;
});
for (let n = 0; n < 10; n++) LETTERS[0x41 + 2 * n] = String(n);
const read = (r: Run, row: number, from = 0, to = 32) => {
  const ppu = r.m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
  let s = '';
  for (let c = from; c < to; c++) s += LETTERS[ppu.vram[ppu.bank(0) + row * 32 + c]] ?? '·';
  return s;
};
const DIRS: [string, number][] = [['left', 64], ['right', 128], ['up', 16], ['down', 32]];
for (const [name, bit] of DIRS)
  for (const n of [1, 2, 3, 4]) {
    const r = new Run();
    const pads: [number, number][] = [[10, 1], [30, 0], [10, 1], [30, 0], [10, 1], [70, 0]];
    for (let k = 0; k < n; k++) pads.push([4, bit], [40, 0]);
    let f = F;
    for (const [len, b] of pads) for (let i = 0; i < len; i++) r.pads[f++] = b;
    for (let i = 0; i < 60; i++) r.pads[f++] = 0;
    r.to(f);
    console.log(`${name} ×${n}: [${read(r, 2, 3, 15).trim()}] $C8=${r.m.ram[0xc8]} $76=${r.m.ram[0x76]} | ${read(r, 22, 7, 25).trim()} / ${read(r, 23, 7, 25).trim()}`);
  }
