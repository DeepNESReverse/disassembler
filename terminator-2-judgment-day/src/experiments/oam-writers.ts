/**
 * Who builds the sprite page (for the objects table, STATUS §22): on one frame, every write to the page
 * `$4014` sends, by PC and the CPU's X and Y, to tell which slot each sprite is drawn for.
 *   node --experimental-strip-types --no-warnings src/experiments/oam-writers.ts <frame>
 */
import { Run } from '../run.ts';

const f = Number(process.argv[2] ?? 2500);
const run = new Run();
run.to(f - 1);
const m = run.m;
let page = -1;
const log: string[] = [];
m.hooks.write = (a, v) => {
  if (a === 0x4014) page = v;
  if (a >= 0x200 && a < 0x800 && a >> 8 === (page < 0 ? 2 : page) && (a & 3) === 0) {
    log.push(`${a.toString(16)}=${v.toString(16)} pc ${m.cpu.pc.toString(16)}/${m.prgOffset(m.cpu.pc).toString(16)} x ${m.cpu.x.toString(16)} y ${m.cpu.y.toString(16)} zp ${[...m.ram.subarray(0, 16)].map((b) => b.toString(16)).join(' ')}`);
  }
};
run.to(f);
console.log(`page $${page.toString(16)}; slots: ${[...Array(16)].map((_, i) => m.ram[0x547 + 2 * i].toString(16)).join(' ')}`);
console.log(`$8400 at PRG ${m.prgOffset(0x8400).toString(16)}`);
console.log(log.join('\n'));
