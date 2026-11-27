/**
 * The room after Bowser, as the game writes it (STATUS §15): the words ("THANK YOU MARIO!" …) and
 * the one Mario saves are not in the castle's area data — the game writes them over the room once the
 * bridge has fallen. Taken off the run, one castle a world: on the frames of the castle's last stay
 * (8-4: past the movie's end, the game played on with no pad, Mario walking to the princess by
 * himself), the frame with the most nametable tiles that differ from the area built by the game's
 * parser (level.ts) — the words written out — is kept: those tiles with their palette, and the
 * sprites the enemy drawer `$E87D` drew for the slot of kind `$35` (the one saved), at the camera.
 *   node --experimental-strip-types --no-warnings src/ending.ts   → out/levels/ending.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { Run } from './run.ts';
import { area, tileAt, type Area } from './level.ts';
import type { Visit } from './area-visits.ts';

export interface Ending {
  world: number;
  area: number;
  frame: number;
  /** The tiles written over the area: area tile x, tile row, tile, palette. */
  tiles: [number, number, number, number][];
  /** The saved one's sprites: area x, y, tile, attr. */
  sprites: [number, number, number, number][];
  /** The palette then (32 entries). */
  palette: number[];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const visits: Visit[] = JSON.parse(readFileSync('out/levels/visits.json', 'utf8'));
  const run = new Run();
  const m = run.m;
  const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number; palette: Uint8Array };
  const nt = new Uint8Array(0x800);
  let camera = 0;
  ppu.scanline = ((scanline) => (line: number) => {
    if (line === 0) camera = m.ram[0x71a] * 256 + m.ram[0x71c];
    scanline(line);
    if (line === 239) for (let n = 0; n < 2; n++) nt.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
  })(ppu.scanline.bind(ppu));
  // The enemy drawer's entries of the sprite page, by slot (objects-table.ts).
  const owner = new Int8Array(64).fill(-1);
  let drawing = -1;
  let drawSp = 0;
  const cpu = m.cpu as unknown as { s: number };
  m.hooks.exec = (pc) => {
    if (drawing >= 0 && cpu.s > drawSp) drawing = -1;
    if (pc === 0xe87d) {
      drawing = m.ram[0x08];
      drawSp = cpu.s;
    }
  };
  let sent: { page: Uint8Array; owner: Int8Array; kind: Uint8Array; flag: Uint8Array } | null = null;
  m.hooks.write = (a, v) => {
    if (a >= 0x200 && a < 0x300) owner[(a - 0x200) >> 2] = drawing;
    if (a === 0x4014 && v === 2) sent = { page: m.ram.slice(0x200, 0x300), owner: owner.slice(), kind: m.ram.slice(0x16, 0x1c), flag: m.ram.slice(0x0f, 0x15) };
  };

  const endings: Ending[] = [];
  for (let w = 0; w < 8; w++) {
    const stays = visits.filter((v) => v.world === w && v.level === 3);
    const last = stays.at(-1)!;
    const built: Area = area(last.area, { world: w });
    const from = w === 7 ? last.to : Math.max(last.from, last.to - 400);
    const to = w === 7 ? last.to + 1200 : last.to - 1;
    let best: Ending | null = null;
    for (let f = from; f <= to; f++) {
      run.to(f);
      const tiles: [number, number, number, number][] = [];
      for (let ty = 4; ty < 30; ty++) {
        for (let sx = (8 - (camera & 7)) & 7; sx + 8 <= 256; sx += 8) {
          const ax = (camera + sx) >> 3;
          const px = ax & 63;
          const base = ((px >> 5) & 1) * 0x400;
          const tile = nt[base + ty * 32 + (px & 31)];
          if (tile === tileAt(built, ax, ty).tile) continue;
          const attr = nt[base + 0x3c0 + (ty >> 2) * 8 + ((px & 31) >> 2)];
          tiles.push([ax, ty, tile, (attr >> (((ty & 2) << 1) | (px & 2))) & 3]);
        }
      }
      if (best && tiles.length <= best.tiles.length) continue;
      const sprites: [number, number, number, number][] = [];
      if (sent) {
        for (let i = 0; i < 64; i++) {
          const s = sent.owner[i];
          if (s < 0 || s > 5 || !sent.flag[s] || sent.kind[s] !== 0x35 || sent.page[i * 4] >= 0xef) continue;
          sprites.push([camera + sent.page[i * 4 + 3], sent.page[i * 4] + 1, sent.page[i * 4 + 1], sent.page[i * 4 + 2]]);
        }
      }
      best = { world: w, area: last.area, frame: f, tiles, sprites, palette: [...ppu.palette] };
    }
    endings.push(best!);
    console.log(`world ${w + 1}: area $${last.area.toString(16)}, frame ${best!.frame}: ${best!.tiles.length} tiles written, ${best!.sprites.length} sprites of the one saved`);
  }
  writeFileSync('out/levels/ending.json', JSON.stringify(endings));
}
