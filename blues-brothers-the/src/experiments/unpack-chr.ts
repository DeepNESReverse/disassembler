/**
 * Does level.ts' `unpackChr` give what the game put in CHR RAM `$1000`-`$1FFF` for each chapter, and
 * is the chapter's palette (level.ts `palette`) the one the PPU has? At a frame early in each chapter's
 * play (the animated tiles `$00`, `$01`, `$0A`, `$0B` left out), and does the decoded map
 * (`decodeMap`) give the nametable bytes the PPU holds then (tile and attribute quadrant at every
 * nametable cell the camera's view covers)?
 *   node --experimental-strip-types --no-warnings src/experiments/unpack-chr.ts
 */
import { Run } from '../../libs/kit/src/run.ts';
import { CHAPTERS, unpackChr, decodeMap } from '../level.ts';

/**
 * A frame of each chapter's play, the fade-in over (STATUS §4). The run: CHR the same but tiles
 * `$EF`-`$FF` (chapter 1), `$D8`-`$FF` (3), `$F8`-`$FF` (5), past the packed stream's end and unused by
 * the maps; the palettes the same; 840 of 840 nametable cells the same in every chapter, and only with
 * the tables in the order top-left, top-right, bottom-left, bottom-right (`$91`, `$93`, `$95`, `$97`).
 */
const AT = (process.env.AT ?? "200,1900,3300,5600,8700").split(",").map(Number);
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { chr: Uint8Array; palette: Uint8Array; vram: Uint8Array; bank(n: number): number };
const animated = new Set([0x00, 0x01, 0x0a, 0x0b]);
for (const c of CHAPTERS) {
  run.to(AT[c.index]);
  const want = unpackChr(c);
  let bad = 0;
  const badTiles = new Set<number>();
  for (let i = 0; i < 0x1000; i++)
    if (!animated.has(i >> 4) && want[i] !== ppu.chr[0x1000 + i]) {
      bad++;
      badTiles.add(i >> 4);
    }
  if (bad) console.log(`   tiles that differ: ${[...badTiles].map((t) => t.toString(16)).join(' ')}`);
  const pal = [...ppu.palette.subarray(0, 16)].map((v) => v & 0x3f);
  const palOk = pal.every((v, i) => (i & 3 ? v === c.palette[i] : true)) && pal[0] === c.palette[0];
  // The nametables against the map: the view at the camera of the frame before (scroll-cells.ts).
  const map = decodeMap(c);
  const cx = m.lineX[0];
  const cy = m.lineY[0];
  const r = m.ram;
  const camX = r[7] | (r[8] << 8);
  const camY = r[9] | (r[10] << 8);
  let tilesBad = 0;
  let attrBad = 0;
  let n = 0;
  // World tile (tx, ty) near the view lies at nametable x = tx*8 mod 512, y = ty*8 mod 240.
  const x0 = camX - (((camX - cx) % 512) + 512) % 512;
  for (let ty = Math.floor(camY / 8) + 1; ty < Math.floor(camY / 8) + 29; ty++)
    for (let tx = Math.floor(camX / 8) + 1; tx < Math.floor(camX / 8) + 31; tx++) {
      if (tx >= map.w || ty >= map.h) continue;
      const nx = (tx * 8) % 512;
      const ny = (ty * 8) % 240;
      const nt = (nx >> 8) & 1;
      const col = (nx & 255) >> 3;
      const row = ny >> 3;
      const base = ppu.bank(nt);
      const tile = ppu.vram[base + row * 32 + col];
      const attr = ppu.vram[base + 0x3c0 + (row >> 2) * 8 + (col >> 2)];
      const g = (attr >> ((((row >> 1) & 1) << 2) | (((col >> 1) & 1) << 1))) & 3;
      n++;
      if (tile !== map.tiles[ty * map.w + tx]) tilesBad++;
      if (g !== map.pal[ty * map.w + tx]) attrBad++;
    }
  void x0;
  console.log(
    `${c.title} (frame ${AT[c.index]}): CHR ${bad ? `${bad} bytes differ` : 'the same'} (${c.chrEnd - c.chrStart} packed bytes); ` +
      `palette ${palOk ? 'the same' : `differs: PPU ${pal.map((v) => v.toString(16)).join(' ')}`}; ` +
      `camera ${camX},${camY}: ${n} tiles, ${tilesBad} tiles and ${attrBad} palettes differ`,
  );
}
