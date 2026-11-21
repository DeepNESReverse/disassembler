import { decode, gameGenie } from '../game-genie.ts';
//   CEIL=24 AT=41602 node --experimental-strip-types --no-warnings src/experiments/mill-ceiling.ts
import { Run } from '../run.ts';
// §47: from the top platform (TAS 41 602: feet y 56) a jump right with the script's #$F9 (and jump-far, the lava floor):
// y, $F1/$F2, $E8, x each frame; CEIL=n: in the air the feet held at y >= n (y set, $F1/$F2 0).
const at = Number(process.env.AT ?? 41600), ceil = Number(process.env.CEIL ?? -1), pad = Number(process.env.PAD ?? 0x81);
const run = new Run(), m = run.m, r = m.ram;
for (let f = at; f < at + 120; f++) run.pads[f] = f < at + 4 ? pad : pad & 0xfe;
run.to(at - 1);
gameGenie(m, ['LESPKGZA', 'LEVPEGZA', 'IAVOVAZA', 'EENZTLAG', 'EENZYLAG', 'EENXALAG', 'EENXPLAG', 'OXNVKXPK'].map(decode));
m.hooks.exec = (pc) => { if (pc === 0x99ee && m.peek(0x99ec) === 0xa9 && m.peek(0x99ed) === 0xfc) m.cpu.a = 0xf9; };
for (let f = at; f < at + 90; f++) {
  run.to(f);
  let y = r[0x447] | (r[0x448] << 8);
  if (ceil >= 0 && r[0xe8] === 2 && (y < ceil || y > 0x8000)) { r[0x447] = ceil & 255; r[0x448] = ceil >> 8; r[0xf1] = 0; r[0xf2] = 0; y = ceil; }
  console.log(f, `x ${r[0x427] | (r[0x428] << 8)} y ${y} F1 ${r[0xf1].toString(16)} F2 ${r[0xf2].toString(16)} E8 ${r[0xe8].toString(16)} lives ${r[0x71c]} health ${r[0x71b]} cam ${r[0xc6] | (r[0xc7] << 8)}`);
}
