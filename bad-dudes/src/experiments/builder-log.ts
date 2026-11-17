/**
 * Every run of the screen lookup (`$AD78`) and the column builder (`$AE42`) between two frames, with
 * the screen index $05, the layout $15, the start block $0B, the rows $0257 and the camera
 * ($0203:$0202, $74) (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/experiments/builder-log.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
const h = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
const w = (a: number) => m.ram[a] | (m.ram[a + 1] << 8);
run.to(from);
const ENTRIES = new Map([
  [0xad78, 'lookup'],
  [0xae42, 'column'],
  [0xaea0, 'rows'],
  [0xadcb, 'attr-row'],
  [0xaec5, 'attr-col'],
  [0xb153, 'row'],
]);
m.hooks.exec = (pc) => {
  const name = ENTRIES.get(pc);
  if (!name || m.prgOffset(pc) !== pc - 0xa000 + 0xe000) return;
  console.log(`${run.frame} ${name.padEnd(8)} $05=${m.ram[5]} $15=${h(w(0x15))} $0B=${h(m.ram[0x0b], 2)} $09=${h(m.ram[9], 2)} $0C=${h(m.ram[0x0c], 2)} $3B=${h(m.ram[0x3b], 2)} rows=${m.ram[0x257]}/${m.ram[0x258]}/${m.ram[0x259]} cam ${w(0x202)},${m.ram[0x74]}`);
};
run.to(to);
