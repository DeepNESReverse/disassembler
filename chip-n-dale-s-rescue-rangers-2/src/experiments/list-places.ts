/**
 * Where the game lays the block list's entries over the run (STATUS §4):
 * - a column entry (`$CBBD STA $052A,X`, the column buffer): the column `$0A` (16 px), the block row
 *   `$0C` + X;
 * - a row entry (`$CCD7 STA $043A,X`, the row buffer): the block row `$0C`, the column `$0A` with its
 *   low nibble X's.
 * Each under the area header last loaded. Out: out/levels/list-places.json, per header the
 * placements `"col,row": block` (16-px units across the 8 × 8 grid: row 16 g + r is grid row g,
 * block row r). With an argument, prints the placements of [from, to] instead.
 *   node --experimental-strip-types --no-warnings src/experiments/list-places.ts [from to]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from '../run.ts';

const run = new Run();
const show = process.argv.length > 3;
const from = Number(process.argv[2] ?? 0);
const to = Number(process.argv[3] ?? run.pads.length - 1);
const cpu = run.m.nes.cpu as unknown as { a: number; x: number; y: number };
let header = 0;
const h = (v: number, n = 2) => v.toString(16).padStart(n, '0');
const out: Record<string, Record<string, number>> = {};
const put = (col: number, row: number, b: number, how: string) => {
  (out[h(header, 4)] ??= {})[`${col},${row}`] = b;
  if (show && run.frame + 1 >= from) console.log(`frame ${run.frame + 1} header $${h(header, 4)} ${how} col ${col} row ${row} (grid ${col >> 4},${row >> 4}) block $${h(b)}`);
};
const exec = run.m.hooks.exec;
run.m.hooks.exec = (pc) => {
  exec?.(pc);
  const r = run.m.ram;
  if (pc === 0xd903) header = cpu.a | (cpu.y << 8);
  else if (pc === 0xcbbd) put(r[0x0a], r[0x0c] + cpu.x, cpu.a, 'column');
  else if (pc === 0xccd7) put((r[0x0a] & 0xf0) | (cpu.x & 15), r[0x0c], cpu.a, 'row');
};
run.to(to);
if (!show) {
  mkdirSync('out/levels', { recursive: true });
  writeFileSync('out/levels/list-places.json', JSON.stringify(out) + '\n');
  for (const [k, v] of Object.entries(out)) console.log(`$${k}: ${Object.keys(v).length} places`);
}
