/**
 * Where a boss can be hit: from one state, for each offset (dx, dy) from an object slot's x/y the
 * crosshair is steered there (as the bot steers it: the shot lands at the crosshair's x - 3, y + 11)
 * and fires A every other frame for N frames; per offset, the boss's bar `$06E5` gained.
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/experiments/aim-grid.ts <at> <N> <slot> [dx list] [dy list] [B=1: the special weapon too, every 30 frames]
 */
import { BUTTON, loadState, saveState } from '../machine.ts';
import { Run } from '../run.ts';

const [at, n, slot] = process.argv.slice(2, 5).map(Number);
const dxs = (process.argv[5] ?? '-32,-16,0,16,32,48').split(',').map(Number);
const dys = (process.argv[6] ?? '-64,-48,-32,-16,0,16').split(',').map(Number);
const run = Run.at(at);
const m = run.m;
const start = saveState(m);
const rows: string[] = [];
for (const dy of dys) {
  const cells: string[] = [];
  for (const dx of dxs) {
    loadState(m, start);
    let f = 0;
    m.nes.beforeVblank = () => {
      const r = m.ram;
      const scroll = r[0xc9] | (r[0xca] << 8);
      const tx = (r[0x3b7 + slot] | (r[0x3d5 + slot] << 8)) - scroll + dx + 3;
      const ty = r[0x44d + slot] + dy - 11;
      let b = f & 1 ? BUTTON.A : 0;
      if (process.env.B && f % 30 === 15) b = BUTTON.B;
      if (tx > r[0x32b] + 2) b |= BUTTON.right;
      else if (tx < r[0x32b] - 2) b |= BUTTON.left;
      if (ty > r[0x32c] + 2) b |= BUTTON.down;
      else if (ty < r[0x32c] - 2) b |= BUTTON.up;
      m.nes.buttons = b;
    };
    const d0 = m.ram[0x6e5];
    for (; f < n; f++) m.frame(m.nes.buttons);
    cells.push(String(m.ram[0x6e5] - d0).padStart(4));
  }
  rows.push(`dy ${String(dy).padStart(4)} |${cells.join('')}`);
}
console.log(`slot ${slot} (type $${m.ram[0x579 + slot].toString(16)}), ${n} frames from ${at}; dx ${dxs.join(' ')}`);
for (const r of rows) console.log(r);
