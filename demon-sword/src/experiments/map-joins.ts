/**
 * Where one map hands over to the next: in an FCEUX capture, the frames around each change of the
 * map `$57`, with the RAM camera (`$25:$23`, `$28:$26`) and the hero (`$83:$82`, `$85:$84`) — the
 * place the hero leaves one map and the place he starts the next, to lay the two side by side.
 *   node --experimental-strip-types --no-warnings src/experiments/map-joins.ts [capture] [--around 40]
 */
import { readCapture } from '../../libs/kit/src/capture.ts';

const args = process.argv.slice(2);
const path = args.find((a) => !a.startsWith('--') && !/^\d+$/.test(a)) ?? 'fceux/1163/movie_capture.play.txt';
const around = args.includes('--around') ? Number(args[args.indexOf('--around') + 1]) : 40;
const frames: { f: number; ram: Uint8Array }[] = [];
const changes: number[] = [];
let last = -1;
for (const c of readCapture(path)) {
  frames.push({ f: c.frame, ram: c.ram.slice(0, 0x300) });
  if (frames.length > 4000) frames.shift();
  if (last >= 0 && c.ram[0x57] !== last && c.ram[0x57] < 10 && last < 10) changes.push(c.frame);
  if (changes.length && c.frame === changes[changes.length - 1] + around) {
    const at = changes[changes.length - 1];
    for (const { f, ram: r } of frames) {
      if (f < at - around || f > at + around || (f - at) % 4) continue;
      console.log(
        `${f}  map ${r[0x57]}  cam ${r[0x25] * 256 + r[0x23]},${r[0x28] * 240 + r[0x26]}  hero ${r[0x83] * 256 + r[0x82]},${r[0x85] * 240 + r[0x84]}`,
      );
    }
    console.log('--');
  }
  last = c.ram[0x57];
}
