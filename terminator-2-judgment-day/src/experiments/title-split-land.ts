// §40: where the title's bank switch lands — the split hooked (src/screen/title-split.ts) at a few event lines,
// the background's banks per scanline read off the PPU's record; also whether the frame after still has it.
//   node --experimental-strip-types --no-warnings src/experiments/title-split-land.ts [bank] [lines…]
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';
import { SCREENS, screenRun } from '../screen/t2-screens.ts';
import { hookTitleSplit } from '../screen/title-split.ts';

const bank = parseInt(process.argv[2] ?? '60', 16);
const lines = (process.argv.slice(3).length ? process.argv.slice(3) : ['100', '128', '160']).map(Number);
for (const line of lines) {
  const m = new Machine(romFile());
  hookTitleSplit(m, { line, bank });
  const s = SCREENS.title;
  screenRun({ ...s, frame: s.frame }, m);
  const snap = (m.ppu as unknown as { snapshot(): { chrLines?: number[][] } }).snapshot();
  const bg = (l: number) => (snap.chrLines?.[l] ?? []).slice(0, 4).map((o) => (o >> 10).toString(16)).join(' ');
  let land = -1;
  for (let l = 0; l < 240; l++) if (bg(l) !== bg(0)) { land = l; break; }
  console.log(`event line ${line}: top ${bg(0)}; switch at line ${land} (${land - line} later) → ${land >= 0 ? bg(land) : '-'}; line 239 ${bg(239)}`);
}
