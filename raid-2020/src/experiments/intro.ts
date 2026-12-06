/**
 * Our pad script (fceux/own-raid-2020.fm2) played by `new Run()`: the frames each screen starts
 * (the background palette changes) and the presses that lead there.
 *   intro.ts [to 600]
 */
import { Run } from '../../libs/kit/src/run.ts';

const to = Number(process.argv[2] ?? 600);
const run = new Run();
let last = '';
for (let f = 1; f <= to; f++) {
  run.to(f);
  const p = [...run.m.ppu.palette.subarray(0, 16)].map((v) => v.toString(16).padStart(2, '0')).join('');
  if (p !== last) console.log(`movie frame ${f}: bg palette ${p}`);
  last = p;
}
const presses = run.pads.map((b, i) => (b ? `${i + 1}:${b.toString(16)}` : '')).filter(Boolean);
console.log('presses (movie frame:pad bits):', presses.join(' '));
