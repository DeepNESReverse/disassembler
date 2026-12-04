// An area's columns as the game decodes them. The run is stopped as `$C7D0`'s area set-up has
// initialised the area's block stream (`JSR $CA96` at `$C8F4` returned: pc `$C8F7`), and from there
// the game's own decoder `$CABB` (A = 13 blocks, output at `($4D)`) is called column after column on
// this NES's CPU — what `$CEA1`/`$CF74` do as the camera moves right. Prints, per area the run
// visits: the area's header (`$8C-$A4`, read from its record at `$C720,X`), the column count `$59`
// reached in the run, and the first columns.
//   node --experimental-strip-types --no-warnings src/experiments/area-columns.ts [columns]
import { readCapture } from '../capture.ts';
import { Run } from '../run.ts';
import { decodeColumns, stopAtAreaStart } from '../columns.ts';

const want = Number(process.argv[2] ?? 8);
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');

// The run's areas and how far right each got ($59, the next column to decode on the right).
const areas: { area: number; from: number; to: number; maxCol: number }[] = [];
for (const c of readCapture()) {
  const a = c.ram[0xa6];
  const cur = areas.at(-1);
  if (!cur || cur.area !== a) areas.push({ area: a, from: c.frame, to: c.frame, maxCol: c.ram[0x59] });
  else {
    cur.to = c.frame;
    cur.maxCol = Math.max(cur.maxCol, c.ram[0x59]);
  }
}
for (const { area, from, to, maxCol } of areas) {
  if (area === 255) continue;
  const run = new Run();
  const at = stopAtAreaStart(run, from, area);
  if (at < 0) {
    console.log(`area ${area}: no set-up between ${from - 5} and ${from + 120}`);
    continue;
  }
  const m = run.m;
  const header = [...m.ram.subarray(0x8c, 0xa5)].map((v) => h(v)).join(' ');
  const cols = decodeColumns(m, want).columns;
  console.log(
    `area ${area} (frames ${from}-${to}, set up at ${at}, $59 up to ${maxCol}) header ${header}`
  );
  cols.forEach((col, i) => console.log(`  col ${String(i).padStart(3)}: ${col.map((v) => h(v)).join(' ')}`));
}
