/**
 * Who puts a kind into a slot (STATUS §24): over a stretch of the run, every write of the kind to
 * `$0547+slot`, with the PC (and its PRG offset), the return addresses on the stack, and what the
 * slots held just before (to see what object, dying, made it).
 *   node --experimental-strip-types --no-warnings src/experiments/kind-maker.ts <kind hex> <from> <to>
 */
import { Run } from '../run.ts';

const kind = parseInt(process.argv[2] ?? '08', 16);
const from = Number(process.argv[3] ?? 1700), to = Number(process.argv[4] ?? 2000);
const run = new Run();
run.to(from - 1);
const m = run.m;
let n = 0;
m.hooks.write = (a, v) => {
  if (a < 0x547 || a >= 0x567 || v !== kind || n >= 12) return;
  n++;
  const s = m.cpu.s, st = [];
  for (let i = 1; i <= 8; i += 2) st.push((((m.ram[0x100 + ((s + i + 1) & 0xff)] << 8) | m.ram[0x100 + ((s + i) & 0xff)]) + 1).toString(16));
  const slots = [...Array(15)].map((_, i) => `${(2 * i + 2).toString(16)}:${m.ram[0x547 + 2 * i + 2].toString(16)}/${(m.ram[0x5a8 + 2 * i + 2] & 0x7f).toString(16)}`).join(' ');
  console.log(`frame ${run.frame + 1} slot ${(a - 0x547).toString(16)} by pc ${m.cpu.pc.toString(16)} (prg ${m.prgOffset(m.cpu.pc).toString(16)}) x ${m.cpu.x.toString(16)} y ${m.cpu.y.toString(16)}; stack ${st.join(' ')}\n   slots (kind/state) ${slots}`);
};
run.to(to);
