/** Find the camera's 16-bit x (lo/hi pairs that mostly rise over the first stage) on the dma514 run. */
import { Machine } from '../../libs/kit/src/machine.ts';
import { readMovie } from '../../libs/kit/src/movie.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
const movie = readMovie();
const m = new Machine(romFile(), { dmaCycles: 514 });
let at = 0;
m.nes.beforeVblank = () => { m.nes.buttons = movie.pads[at + 1] ?? 0; at++; };
const snaps: Uint8Array[] = [];
while (at <= 2000) { m.frame(m.nes.buttons); if (at % 10 === 0 && at >= 150) snaps.push(m.ram.slice()); }
const res: [number, number, number, number][] = [];
for (let lo = 0; lo < 0x800; lo++) for (const hi of [lo + 1, lo + 0x10, lo + 0x20, lo - 1]) {
  if (hi < 0 || hi >= 0x800) continue;
  let up = 0, down = 0, big = 0;
  for (let i = 1; i < snaps.length; i++) {
    const a = snaps[i - 1][hi] * 256 + snaps[i - 1][lo], b = snaps[i][hi] * 256 + snaps[i][lo];
    if (b > a && b - a < 64) up++; else if (b < a) down++;
    if (Math.abs(b - a) >= 64) big++;
  }
  const last = snaps.at(-1)!, firstS = snaps[0];
  const gain = last[hi] * 256 + last[lo] - (firstS[hi] * 256 + firstS[lo]);
  if (up > 60 && down < 10 && big < 5) res.push([lo, hi, up, gain]);
}
res.sort((a, b) => b[2] - a[2]);
console.log(res.slice(0, 12).map(([l, h, u, g]) => `${l.toString(16)}/${h.toString(16)} up${u} gain${g}`).join('\n'));
