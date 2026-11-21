// Every instruction in PRG that reads or writes an absolute address (LDA/STA/INC/DEC/CMP/... abs, abs,X/Y), with
// the code round it. node --experimental-strip-types --no-warnings src/experiments/find-ref.ts 073E [before] [after]
import { disassemble } from '@xromdev/cpu6502';
import { romFile } from '../rom.ts';
const rom = romFile(); const prg = rom.subarray(16, 16 + rom[4] * 16384);
const addr = parseInt(process.argv[2], 16); const lo = addr & 255, hi = addr >> 8;
const before = Number(process.argv[3] ?? 6), after = Number(process.argv[4] ?? 10);
const ABS = new Set([0xad, 0x8d, 0xee, 0xce, 0xcd, 0xec, 0xcc, 0xae, 0xac, 0x8e, 0x8c, 0xbd, 0xb9, 0x9d, 0x99, 0x6d, 0xed, 0x2d, 0x0d, 0x4d, 0x2c, 0xbe, 0xbc, 0xfe, 0xde, 0x0e, 0x4e, 0x2e, 0x6e]);
for (let i = 0; i < prg.length - 2; i++) {
  if (prg[i + 1] !== lo || prg[i + 2] !== hi || !ABS.has(prg[i])) continue;
  const bank = i >> 13, at = (i & 0x1fff);
  const start = Math.max(0, i - before * 2);
  const lines = disassemble(prg.subarray(start, i + after * 3), 0).map((l) => l);
  console.log(`-- 8K bank ${bank} +${at.toString(16)}`);
  console.log(disassemble(prg.subarray(start, i + after * 3), (start & 0x1fff)).slice(0, before + after).join('\n'));
  void lines;
}
