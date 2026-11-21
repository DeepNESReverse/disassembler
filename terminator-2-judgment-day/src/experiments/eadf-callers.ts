import { romFile } from '../rom.ts';
const rom = romFile(); const prg = rom.subarray(16, 16 + rom[4] * 16384);
for (let i = 2; i < prg.length - 2; i++) if (prg[i] === 0x20 && prg[i + 1] === 0xdf && prg[i + 2] === 0xea) {
  const bank = i >> 13; const pre = Array.from(prg.subarray(i - 6, i), (v) => v.toString(16).padStart(2, '0')).join(' ');
  console.log(`bank ${bank} prg ${i.toString(16)} (+${(i & 0x1fff).toString(16)}) before: ${pre}`);
}
