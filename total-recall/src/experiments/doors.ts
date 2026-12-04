// Every area's ways out (STATUS §9): `$E615-$E647` walks a list at `($7D)` of 7-byte entries — x
// from, x to, y from, y to (the hero's place, in the game's halved units), then the next area
// (`$AC`), `$AD` and `$AE` (where in it) — ended by `$FF`; the hero inside an entry's box sets the
// next area, and `$C7CE` takes `$AC` into `$A6`. Stops each area of the run at its set-up (columns.ts)
// and prints its list from the mapped memory.
//   node --experimental-strip-types --no-warnings src/experiments/doors.ts
import { stopAtAreaStart } from '../columns.ts';
import { runAreas } from '../level.ts';
import { Run } from '../run.ts';

const hex = (v: number) => v.toString(16).toUpperCase().padStart(2, '0');
for (const [area, from] of [...runAreas()].sort((a, b) => a[1] - b[1])) {
  const run = new Run();
  const frame = stopAtAreaStart(run, from, area);
  if (frame < 0) continue;
  const m = run.m;
  // The list may be pointed at after the stream is ready: play on to the area's first frame of play.
  const p = m.ram[0x7d] | (m.ram[0x7e] << 8);
  const rows: string[] = [];
  for (let i = 0; i < 20 * 7; i += 7) {
    if (m.peek(p + i) === 0xff) break;
    const e = Array.from({ length: 7 }, (_, k) => m.peek(p + i + k));
    rows.push(`x ${e[0]}-${e[1]} y ${e[2]}-${e[3]} → area ${e[4]} (${hex(e[5])} ${hex(e[6])})`);
  }
  console.log(`area ${area} (frame ${frame}) list at $${p.toString(16)}: ${rows.join('; ') || 'none'}`);
}
