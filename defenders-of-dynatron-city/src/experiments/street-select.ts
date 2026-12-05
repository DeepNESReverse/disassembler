/**
 * Our street select: a new game's first scene is $07F6 = $86 ($A707 LDA #$86, bank 9), and scene n's
 * row in the tables at $B40E (area), $B418/$B428 (camera lo/hi), $B438 ($15), $B448 (hero y),
 * $B458/$B468 (hero x lo/hi) puts the hero there ($B3B9, bank 9). Scene 6 is C STREET; the game's
 * other street scenes are 3 (1ST AVE), 7 (B STREET), 8 (5TH AVE). Each street tried from frame 600
 * with the run's pads: the area, camera and hero after the load, and a picture on frame `SHOT`
 * (out/hacks-work/street-<area>.png).
 *   node --experimental-strip-types --no-warnings src/experiments/street-select.ts [area hex …]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encode } from '../../libs/kit/src/game-genie.ts';
import { encodePng } from '../../libs/nes/src/png.ts';
import { Trials } from './trials.ts';

mkdirSync('out/hacks-work', { recursive: true });
const SHOT = Number(process.env.SHOT ?? 900);
const t = new Trials([600]);
const r = t.r;
const h = (v: number) => v.toString(16).padStart(2, '0');

/** The codes that start a new game in `area` with the hero at x (and the camera at cam). */
export function streetCodes(area: number, x?: number, cam?: number): string[] {
  const c = [encode({ address: 0xb414, value: area, compare: 0x1e }), encode({ address: 0xb3fc, value: area, compare: 0x1e })];
  if (x !== undefined) {
    c.push(encode({ address: 0xb45e, value: x & 255, compare: 0xa2 }));
    if (x >> 8 !== 0) c.push(encode({ address: 0xb46e, value: x >> 8, compare: 0x00 }));
  }
  if (cam !== undefined) {
    c.push(encode({ address: 0xb41e, value: cam & 255, compare: 0xf6 }));
    if (cam >> 8 !== 1) c.push(encode({ address: 0xb42e, value: cam >> 8, compare: 0x01 }));
  }
  return c;
}

const areas = process.argv.slice(2).map((a) => parseInt(a, 16));
for (const area of areas.length ? areas : [0x16, 0x02, 0x1e, 0x24, 0x28, 0x09, 0x2c, 0x33, 0x38, 0x3c]) {
  const gg = streetCodes(area).join(' ');
  const seen: string[] = [];
  t.trial({ gg }, 600, SHOT - 600, (f) => {
    if (f === 795 || f === SHOT) seen.push(`f${f}: $80 ${h(r[0x80])} cam ${r[0x13] | (r[0x14] << 8)} hero x ${r[0x620] | (r[0x640] << 8)} y ${r[0x6a0]} HEALTH ${h(r[0xeb])}`);
    if (f === SHOT) writeFileSync(`out/hacks-work/street-${h(area)}.png`, encodePng(t.m.ppu.pixels.subarray(0, 256 * 240), 256, 240, 1));
  });
  console.log(`${h(area)} ${gg}: ${seen.join(' | ')}`);
}
