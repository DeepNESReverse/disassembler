/**
 * The background palette buffer $0230-$023F in FCEUX's capture, per stage ($00EE), each distinct
 * value with its first frame and frame count; matched against the cartridge's palette table
 * ($D882: pointers to 9 bytes = palettes 0-2 colours 1-3; palette 3 is $D8CE, colour 0 is $0F).
 *   node --experimental-strip-types --no-warnings src/experiments/stage-palettes.ts
 */
import { readCapture } from '../../libs/kit/src/capture.ts';
import { romFile } from '../rom.ts';
const prg = romFile().subarray(16);
const fx = (a: number) => prg[0x1c000 + a - 0xc000];
const table = Array.from({ length: 20 }, (_, k) => {
  const p = fx(0xd882 + 2 * k) | (fx(0xd883 + 2 * k) << 8);
  return Array.from({ length: 9 }, (_, j) => fx(p + j).toString(16).padStart(2, '0')).join('');
});
const seen = new Map<string, { first: number; n: number }>();
for (const { frame, ram } of readCapture('fceux/movie_capture.play.txt')) {
  const pal = [...ram.subarray(0x230, 0x240)].map((v) => v.toString(16).padStart(2, '0')).join('');
  const k = `${ram[0xee]} ${pal}`;
  const s = seen.get(k);
  if (s) s.n++; else seen.set(k, { first: frame, n: 1 });
}
for (const [k, { first, n }] of seen) {
  if (n < 30) continue;
  const [stage, pal] = k.split(' ');
  const nine = pal.slice(2, 8) + pal.slice(10, 16) + pal.slice(18, 24);
  console.log(`$EE ${stage}  ${pal}  from ${first}  ${n} frames  table #${table.indexOf(nine)}`);
}
