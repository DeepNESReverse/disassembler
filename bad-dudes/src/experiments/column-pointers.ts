/**
 * The pointers the column builder (`$AE42`, bank at PRG $0E000) works with, each time it runs:
 * the screen's layout ($15), the blocks' tiles ($25) and attributes ($13), with the PRG offset each
 * points at and the column ($0B) (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/experiments/column-pointers.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
const h = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
const w = (a: number) => m.ram[a] | (m.ram[a + 1] << 8);
let last = '';
run.to(from);
m.hooks.exec = (pc) => {
  if (pc !== 0xae42 || m.prgOffset(pc) !== 0x0ee42) return;
  const s = `layout $${h(w(0x15))}=prg ${h(m.prgOffset(w(0x15)), 5)}  tiles $${h(w(0x25))}=prg ${h(m.prgOffset(w(0x25)), 5)}  attr $${h(w(0x13))}=prg ${h(m.prgOffset(w(0x13)), 5)}`;
  const line = `${s}  rows ${m.ram[0x257]}`;
  if (line !== last) console.log(`frame ${run.frame}: ${line}  col ${m.ram[0x0b]}  $09=${h(m.ram[9], 2)}`);
  last = line;
};
run.to(to);
