/**
 * Every CPU read of one address between two movie frames: the frame, the PC, the registers and the
 * zero-page pointers the instruction may have used — to see how the game finds a table entry.
 *   node --experimental-strip-types --no-warnings src/experiments/who-reads-at.ts <from> <to> <address hex>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const target = parseInt(process.argv[4], 16);
const run = new Run();
run.to(from);
const m = run.m;
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const h = (v: number, w = 2) => v.toString(16).padStart(w, '0');
const read = m.hooks.read;
m.hooks.read = (a, v) => {
  read?.(a, v);
  if (a !== target) return;
  const c = m.cpu;
  const zp = [0x60, 0x61, 0x62, 0x63, 0x64, 0xf8, 0xf9, 0xfa, 0xfb, 0xfc, 0xfd, 0xfe, 0xff].map((z) => `${h(z)}=${h(m.ram[z])}`).join(' ');
  console.log(`frame ${run.frame + 1} pc $${h(pc, 4)} = ${h(v)}  a ${h(c.a)} x ${h(c.x)} y ${h(c.y)}  $10=${h(m.ram[0x10])}  ${zp}`);
};
run.to(to);
