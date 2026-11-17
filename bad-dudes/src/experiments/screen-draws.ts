/**
 * The whole-screen drawer `$AC40` (rows of blocks straight to the PPU, two tiles a block: the left
 * pair, then the same row's right pair) and its caller: on each call, the layout `($15)`, how many
 * layout bytes it draws (`$0256`), the PPU address it starts at and the level ($02C0) (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/experiments/screen-draws.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { v: number };
const h = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
const w = (a: number) => m.ram[a] | (m.ram[a + 1] << 8);
run.to(from);
m.hooks.exec = (pc) => {
  if (pc !== 0xac40 || m.prgOffset(pc) !== 0x0ec40) return;
  const sp = m.cpu.s;
  const ret = (m.ram[0x100 + sp + 1] | (m.ram[0x100 + sp + 2] << 8)) + 1 - 3;
  console.log(`${run.frame} $AC40 from $${h(ret)} ($15)=$${h(w(0x15))} $0256=${h(m.ram[0x256], 2)} ppu $${h(ppu.v & 0x3fff)} level ${m.ram[0x2c0]} $05=${m.ram[5]} $02C1=${h(m.ram[0x2c1], 2)}`);
};
run.to(to);
