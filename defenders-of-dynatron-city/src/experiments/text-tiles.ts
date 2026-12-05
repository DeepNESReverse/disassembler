/**
 * Where is "YOU ARE ON 6TH AVE." on screen at a frame, and with which tile numbers?
 *   node --experimental-strip-types --no-warnings src/experiments/text-tiles.ts [frame 29000]
 * Searches the four nametables for the letter pattern of "YOU ARE ON xTH AVE." (equal letters equal tiles).
 */
import { Run } from '../../libs/kit/src/run.ts';

const f = Number(process.argv[2] ?? 29000);
const run = new Run();
run.to(f);
const s = run.m.ppu.snapshot();
const nt = s.nametables;
const text = 'YOU ARE ON 6TH AVE.';
for (let i = 0; i + text.length <= 0x1000; i++) {
  let ok = true;
  for (let a = 0; a < text.length && ok; a++)
    for (let b = a + 1; b < text.length && ok; b++)
      if ((text[a] === text[b]) !== (nt[i + a] === nt[i + b])) ok = false;
  if (ok) {
    const row = nt.subarray(i - (i % 32), i - (i % 32) + 32);
    console.log(`nametable ${(i >> 10)} row ${(i & 0x3ff) >> 5} col ${i & 31}:`, [...nt.subarray(i, i + text.length)].map((t) => t.toString(16).padStart(2, '0')).join(' '));
    console.log('  whole row:', [...row].map((t) => t.toString(16).padStart(2, '0')).join(' '));
  }
}
console.log('ctrl', s.ctrl.toString(16), 'lines 176..239 nt/x/y:', [176, 184, 192, 200, 208].map((l) => `${l}:${run.m.lineNt[l].toString(16)}/${run.m.lineX[l]}/${run.m.lineY[l]}`).join(' '));
