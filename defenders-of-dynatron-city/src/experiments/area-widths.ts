/**
 * The area's width from `$D609,Y & $0F` (the last screen, `$12`) against the cartridge's own layout:
 * where an area's attribute map follows its map in banks 0/1, the gap is screens × 48 bytes; and
 * maps that follow one another are as long as the first one's screens (sewers: their attribute
 * maps lie elsewhere). Prints each area that agrees, disagrees, or cannot be told.
 *   area-widths.ts
 */
import { areas } from '../level.ts';

const all = areas();
let agree = 0;
let differ = 0;
let unknown = 0;
const starts = [...new Set(all.map((a) => a.map))].sort((x, y) => x - y);
for (const a of all) {
  const size = a.screens * 48;
  const gap = a.attrs - a.map;
  const next = starts.find((s) => s > a.map);
  let how: string;
  if (gap === size) {
    how = 'attrs at map + screens × 48';
    agree++;
  } else if (next !== undefined && next - a.map === size) {
    how = 'next map at map + screens × 48';
    agree++;
  } else if (gap > 0 && gap < 0x400 && gap % 48 === 0) {
    how = `DIFFERS: gap ${gap / 48} screens`;
    differ++;
  } else {
    how = `cannot tell (gap $${gap.toString(16)}, next ${next ? '$' + (next - a.map).toString(16) : '-'})`;
    unknown++;
  }
  console.log(`area ${String(a.id).padStart(2)}: ${a.screens} screens — ${how}`);
}
console.log(`${agree} agree, ${differ} differ, ${unknown} cannot be told`);
