/**
 * Which way a screen's row table runs, and where the field lies in the nametable ring (STATUS §4): on a
 * frame of the run, every nametable row of both pages is looked up among the rows of the screen the
 * camera stands on (level.ts) — the row index whose 32 tiles agree most, and how many agree.
 *   node --experimental-strip-types --no-warnings src/experiments/row-order.ts <frame> [page dx]
 */
import { Run } from '../run.ts';
import { area, areaOf, screen, tileOf } from '../level.ts';

const f = Number(process.argv[2] ?? 1200);
const dx = Number(process.argv[3] ?? 0);
const run = new Run();
run.to(f);
const ram = run.m.ram;
const k = areaOf(ram[0x3d], ram[0x3e]);
const a = area(k);
const page = ram[0xdc] + dx;
const off = a.pages[page];
const s = screen(a.bank, off);
const nt = (run.m.ppu as unknown as { snapshot(): { nametables: Uint8Array } }).snapshot().nametables;
console.log(`frame ${f} area ${k} camera x ${ram[0xdb] + 256 * ram[0xdc]} y ${ram[0xdd] + 256 * ram[0xde]} page ${page} screen $${off.toString(16)}`);
for (const p of [0, 0x800]) {
  for (let ry = 0; ry < 30; ry++) {
    let best = -1;
    let bestN = -1;
    for (let r = 0; r < 30; r++) {
      let n = 0;
      for (let c = 0; c < 32; c++) if (nt[p + ry * 32 + c] === tileOf(s, c, r)) n++;
      if (n > bestN) [best, bestN] = [r, n];
    }
    console.log(`nt $${(0x2000 + p).toString(16)} row ${String(ry).padStart(2)}: screen row ${String(best).padStart(2)} (${bestN}/32)`);
  }
}
