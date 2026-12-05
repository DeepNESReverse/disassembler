/**
 * Every message line the TAS shows in the status bar (nametable 0, row 24), decoded with the font
 * found by text-tiles.ts (font.ts).
 *   node --experimental-strip-types --no-warnings src/experiments/messages-shown.ts [every 4] [from 0] [to end]
 * Prints each change of the decoded row with its first frame, plus $E1 $E9 $ED at that frame.
 */
import { Run } from '../../libs/kit/src/run.ts';

import { tileChar } from './font.ts';

const every = Number(process.argv[2] ?? 4);
const from = Number(process.argv[3] ?? 0);
const run = new Run();
const to = Number(process.argv[4] ?? run.pads.length - 1);
let last = '';
const h = (n: number) => n.toString(16).padStart(2, '0');
for (let f = from; f <= to; f += every) {
  run.to(f);
  const nt = run.m.ppu.snapshot().nametables;
  const text = [...nt.subarray(24 * 32 + 3, 24 * 32 + 28)].map(tileChar).join('').trim();
  if (text !== last) {
    const r = run.m.ram;
    console.log(String(f).padStart(5), JSON.stringify(text), `e1=${h(r[0xe1])} e9=${h(r[0xe9])} ed=${h(r[0xed])}`);
    last = text;
  }
}
