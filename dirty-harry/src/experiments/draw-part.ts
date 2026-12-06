/**
 * A part of a map drawn whole, to look at: level $CA, part $0526, columns, the look of a frame.
 *   node --experimental-strip-types --no-warnings src/experiments/draw-part.ts <ca> <part> <c0> <c1> <out.png> [--inside] [--map bank:addr] [--strips bank] [--chr 0,1,2,3] [--pal hex32]
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/kit/libs/nes/src/png.ts';
import { mapPointer, stripBank } from '../level.ts';
import { tilesOf, draw } from '../render.ts';

const a = process.argv.slice(2);
const opt = (k: string, d: string) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const [ca, part, c0, c1] = a.slice(0, 4).map(Number);
const chr = opt('--chr', '0,1,2,3').split(',').map((s) => parseInt(s, 16));
const pal = opt('--pal', '0f3d00070f3d00110f1630070f1a3807').match(/../g)!.map((s) => parseInt(s, 16));
const mp = opt('--map', '');
const map: [number, number] = mp ? (mp.split(':').map((v) => parseInt(v, 16)) as [number, number]) : mapPointer(ca, part);
const t = tilesOf(map, (a.includes('--strips') ? parseInt(opt('--strips', '0'), 16) : stripBank(ca, a.includes('--inside'))), c0, c1);
const { W, H, px } = draw(t, { chr, palette: pal });
writeFileSync(a[4], encodePng(px, W, H, 1));
console.log(`map ${map[0]}:${map[1].toString(16)} ${W}x${H}`);
