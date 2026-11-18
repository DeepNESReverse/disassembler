/**
 * Where the nametable writes of movie frames <from>..<to> land: per frame, the nametable, the tile
 * rows and columns written (attribute bytes apart), to see what the game redraws.
 *   node --experimental-strip-types --no-warnings src/experiments/nt-writes.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
let cur: { f: number; cells: number[]; attrs: number } | null = null;
const flush = () => {
  if (!cur || (!cur.cells.length && !cur.attrs)) return;
  const rows = new Set(cur.cells.map((c) => (c & 0x3ff) >> 5));
  const cols = new Set(cur.cells.map((c) => (c & 31) | (c & 0x400 ? 32 : 0)));
  const r = [...rows].sort((a, b) => a - b);
  const c = [...cols].sort((a, b) => a - b);
  console.log(`frame ${cur.f}: ${cur.cells.length} tiles, rows ${r[0]}-${r[r.length - 1]}, columns ${c.join(',')}; ${cur.attrs} attribute bytes`);
};
run.m.hooks.write = (a) => {
  if (a !== 0x2007) return;
  const v = run.m.vramAddress;
  if (v < 0x2000 || v >= 0x3000) return;
  const f = run.frame + 1;
  if (!cur || cur.f !== f) flush(), (cur = { f, cells: [], attrs: 0 });
  if ((v & 0x3ff) >= 0x3c0) cur.attrs++;
  else cur.cells.push(v & 0x7ff);
};
run.to(to);
flush();
