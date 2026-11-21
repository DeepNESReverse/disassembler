// §43: can the hospital be ridden to the top in one go with the elevator's code (EUOXOAEI, §30)? From the TAS at
// `from` (by the elevator's door), Up held (or PAD) for `frames`, with CODES (default the elevator's) — logged:
// the area $D1, the player's place ($0427/$0447 + $0448), cards held $0736 and at the last ride $0737, each change.
//   CODES="" node --experimental-strip-types --no-warnings src/experiments/elevator-top.ts [from] [frames]
import { decode, gameGenie } from '../game-genie.ts';
import { Run } from '../run.ts';

const from = Number(process.argv[2] ?? 15470), frames = Number(process.argv[3] ?? 3000);
const codes = (process.env.CODES ?? 'EUOXOAEI').split(/[\s,]+/).filter(Boolean);
const pad = Number(process.env.PAD ?? 0x10);
const run = new Run(), m = run.m, r = m.ram;
for (let f = from; f <= from + frames + 1; f++) run.pads[f] = pad;
run.to(from - 1);
if (codes.length) gameGenie(m, codes.map(decode));
let last = '';
for (let f = from; f <= from + frames; f++) {
  run.to(f);
  const k = `area ${r[0xd1]} cards ${r[0x736]}/${r[0x737]} floor y ${r[0x447] | (r[0x448] << 8)}`;
  if (k !== last) { console.log(`${f}: ${k}  x ${r[0x427] | (r[0x428] << 8)}`); last = k; }
}
