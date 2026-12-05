/**
 * The city map screen (area $80 = 08) at a TAS frame: the sprites on it (OAM) and the nametable
 * rows decoded with the font (text-tiles.ts), to see what is sprite and what is background.
 *   node --experimental-strip-types --no-warnings src/experiments/map-screen.ts [frame 2600]
 */
import { Run } from '../../libs/kit/src/run.ts';
import { tileChar } from './font.ts';

const f = Number(process.argv[2] ?? 2600);
const run = new Run();
run.to(f);
const s = run.m.ppu.snapshot();
const h = (n: number) => n.toString(16).padStart(2, '0');
const r = run.m.ram;
console.log(`frame ${f} $80=${h(r[0x80])} $7F=${h(r[0x7f])} $13/$14=${h(r[0x14])}${h(r[0x13])} lines 0/100 x,y: ${run.m.lineX[0]},${run.m.lineY[0]} ${run.m.lineX[100]},${run.m.lineY[100]}`);
const spr: string[] = [];
for (let i = 0; i < 64; i++) {
  const [y, t, a, x] = s.oam.subarray(i * 4, i * 4 + 4);
  if (y < 0xef) spr.push(`#${i} x${x} y${y} t${h(t)} a${h(a)}`);
}
console.log(spr.join('\n'));
for (let row = 0; row < 30; row++) {
  const line = [...s.nametables.subarray(row * 32, row * 32 + 32)];
  console.log(String(row).padStart(2), line.map(h).join(' '), '|', line.map(tileChar).join(''));
}
