/**
 * The maps against the game's camera, every frame of a visit (visit.ts: the level from the title or
 * its password, Harry immortal, our own presses — no TAS exists): each of the field's 32 × 28 tiles
 * the PPU drew (the nametable it read at the line's scroll, m.lineX/lineY, two points per tile near
 * its corners) against the decoded map of the place the game is in (`$0526`, `$CA`, `$061D`) at the
 * camera: world x = `$E6/$E7` × 16 + `$07A3` at the line's scroll, the nametable's rows 0-27 the
 * map's rows (STATUS §4).
 *
 *   node --experimental-strip-types --no-warnings src/check.ts <level> <frames> [pattern] [--json out]
 * pattern as visit-stills.ts (`right:30,right+A:10,right+B:4` repeated).
 */
import { writeFileSync } from 'node:fs';
import { BUTTON, Visit } from './visit.ts';
import { mapPointer, stripBank } from './level.ts';
import { tilesOf } from './render.ts';
import { near } from '../libs/kit/maps/place.ts';

const a = process.argv.slice(2);
const [level, frames] = [Number(a[0]), Number(a[1])];
const pat = a[2] && !a[2].startsWith('--') ? a[2] : 'right:30,right+A:10,right+B:4';
const steps = pat.split(',').map((s) => {
  const [k, f] = s.split(':');
  return [k.split('+').reduce((b, x) => b | (BUTTON as Record<string, number>)[x], 0), Number(f)] as const;
});
const v = new Visit(level as 1 | 2 | 3);
const m = v.m, r = m.ram;
const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
const maps = new Map<string, ReturnType<typeof tilesOf>>();
const mapOf = (ca: number, lv: number, inside: boolean) => {
  const k = `${lv}/${ca}/${inside}`;
  if (!maps.has(k)) maps.set(k, tilesOf(mapPointer(ca, lv), stripBank(ca, inside), 0, 1100));
  return maps.get(k)!;
};
const stats = { frames: 0, skipped: 0, tiles: 0, differ: 0, framesWithDiff: 0, patched: 0, xMin: Infinity, xMax: -Infinity };
// The game's background patches: `$A351-$A397` (bank $1D, from the NMI) writes a 2 × 2 block of
// `$0608` (or the one blank tile `$F3`) at `$060A/$060B` — a pickup drawn in the background taken
// (`$F549`: `$F3` after the pickup's sound `$1E`), a door opened (`$B852`: `$83`), `$E869` (`$6F`).
// Their nametable cells are not the map's from then on until the map's column is drawn there again.
const patched = new Set<number>();
m.hooks.write = (addr: number) => {
  const pc = (m.cpu as unknown as { pc: number }).pc;
  if (addr === 0x2007 && m.bankAt(0xa000) === 0x1d && pc >= 0xa351 && pc <= 0xa397) patched.add(m.vramAddress & 0x2fff);
  else if (addr === 0x2007 && m.bankAt(0xa000) === 0x1d && pc >= 0xa3c6 && pc <= 0xa4b0) patched.delete(m.vramAddress & 0x2fff);
};
const bad: string[] = [];
let f = 0;
v.onFrame = () => {
  f++;
  const ca = r[0xca], lv = r[0x526];
  // Not yet in play: the level's loader has not set the camera column (`$E6/$E7` past any map).
  const col = r[0xe6] | (r[0xe7] << 8);
  if (ca === 1 || ca === 3 || lv > 2 || col > 0x7ff || !(m.ppu as unknown as { mask: number }).mask) return void stats.skipped++;
  const t = mapOf(ca, lv, (r[0x61d] | r[0x61e]) !== 0);
  // The PPU draws the frame with the scroll the NMI wrote (`$F5DE`: `$06`, `$07` bit 0), the camera
  // before this frame's move: the world x is the camera's, moved to the line's own scroll.
  // The world x is the camera's column `$E6/$E7` × 16 + its fine x `$07A3` (both moved with the
  // scroll at `$A6C6-$A6F1`); `$06/$07` is only the scroll — after a restart the two part (level 2,
  // frame 953: scroll 312 at column 1, against column 3 at the level's start).
  const cam = r[6] | (r[7] << 8);
  const wx = ((r[0xe6] | (r[0xe7] << 8)) * 16 + (r[0x7a3] & 15)) + near(m.lineX[8] - (cam & 511), 512);
  stats.frames++;
  stats.xMin = Math.min(stats.xMin, wx);
  stats.xMax = Math.max(stats.xMax, wx + 256);
  let d = 0;
  for (let ty = 0; ty < 28; ty++)
    for (let tx = 0; tx < 32; tx++)
      for (const [ox, oy] of [[1, 1], [6, 6]]) {
        const line = ty * 8 + oy;
        const px = (m.lineX[line] + tx * 8 + ox) & 511, py = m.lineY[line] % 480;
        // The map row is the nametable row the PPU read (rows 0-27 the map's): a hit's screen shake
        // (level 3, frame 440) moves the y scroll; rows 28-29 hold no map.
        const row = (py % 240) >> 3;
        if (row >= 28) continue;
        const want = t.tiles[row * t.w + ((wx + tx * 8 + ox) >> 3)];
        const ntAddr = 0x2000 + ((px >> 8) | (py >= 240 ? 2 : 0)) * 0x400 + ((py % 240) >> 3) * 32 + ((px & 255) >> 3);
        const got = ppu.vram[ppu.bank((px >> 8) | (py >= 240 ? 2 : 0)) + ((py % 240) >> 3) * 32 + ((px & 255) >> 3)];
        stats.tiles++;
        if (got !== want && patched.has(ntAddr)) stats.patched++;
        else if (got !== want) {
          d++;
          if (d === 1 && bad.length < 40) bad.push(`frame ${f} cam ${wx + 256} tile ${tx},${ty}: ppu ${got.toString(16)} map ${want?.toString(16)}`);
        }
      }
  stats.differ += d;
  if (d) stats.framesWithDiff++;
};
while (f < frames) for (const [b, k] of steps) v.press(b, k);
console.log(`level ${level}: ${stats.frames} frames checked (${stats.skipped} skipped: CA 1/3, blank, not in play), ${stats.tiles} tile points, ${stats.differ} differ on ${stats.framesWithDiff} frames (+ ${stats.patched} the game's patches); world x ${stats.xMin}-${stats.xMax}`);
for (const s of bad) console.log('  ' + s);
if (a.includes('--json')) writeFileSync(a[a.indexOf('--json') + 1], JSON.stringify({ level, ...stats, bad }, null, 1));
