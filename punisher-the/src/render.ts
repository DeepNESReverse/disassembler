/**
 * Every stage the run plays drawn whole from the cartridge (level.ts) -> out/levels/<stage>.png, with
 * the background CHR banks the PPU reads on line 100 and the palette, both at a frame of the bot's
 * run inside the stage (`LOOK`, from src/experiments/stages.ts).
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/render.ts [stage …]
 *   LOOK_AT=<frame> … src/render.ts <stage>   — one stage with the look of another frame
 *   … src/render.ts rooms   — the boss rooms (out/levels/room-<n>.png), the look 600 frames in, line 30
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { Run } from './run.ts';
import { FIELD, room, roomTileAt, stage, tileAt, type Stage } from './level.ts';
import { BOSSES } from './maps.ts';
import { PLAYED } from './stages.ts';

export interface Look {
  /** The CHR ROM offset of each of the background's 1 KB slots. */
  slots: number[];
  palette: Uint8Array;
}

/** The background's banks and palette at movie frame `f` (a run not past it yet). */
export function lookAt(run: Run, f: number, line = 100): Look {
  const m = run.m;
  const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number };
  let slots: number[] = [];
  const scanline = ppu.scanline.bind(ppu);
  ppu.scanline = (l) => {
    scanline(l);
    if (l === line) {
      const base = ppu.ctrl & 0x10 ? 0x1000 : 0;
      slots = [0, 1, 2, 3].map((i) => m.nes.mapper.chrAt!(base + i * 0x400));
    }
  };
  run.to(f);
  ppu.scanline = scanline;
  return { slots, palette: m.ppu.palette.slice() };
}

export function drawStage(s: Stage, look: Look, chr: Uint8Array) {
  return drawMap(s.width, (tx, ty) => tileAt(s, tx, ty), look, chr);
}

export function drawMap(width: number, tile: (tx: number, ty: number) => { tile: number; palette: number }, look: Look, chr: Uint8Array) {
  const height = FIELD;
  const pixels = new Uint32Array(width * height);
  for (let ty = 0; ty < height / 8; ty++) {
    for (let tx = 0; tx < width / 8; tx++) {
      const t = tile(tx, ty);
      const a = look.slots[t.tile >> 6] + (t.tile & 63) * 16;
      for (let y = 0; y < 8; y++) {
        const lo = chr[a + y];
        const hi = chr[a + y + 8];
        for (let x = 0; x < 8; x++) {
          const c = ((lo >> (7 - x)) & 1) | (((hi >> (7 - x)) & 1) << 1);
          const index = c === 0 ? look.palette[0] : look.palette[t.palette * 4 + c];
          pixels[(ty * 8 + y) * width + tx * 8 + x] = NES_RGB[index & 0x3f];
        }
      }
    }
  }
  return { pixels, width, height };
}

if (import.meta.url === `file://${process.argv[1]}` && process.argv[2] === 'rooms') {
  mkdirSync('out/levels', { recursive: true });
  const run = new Run();
  for (const b of BOSSES) {
    const look = lookAt(run, b.from + 600, 30); // the blocks' banks: from line 66 the boss's layer has its own
    const r = room(b.room);
    const { pixels, width, height } = drawMap(256, (tx, ty) => roomTileAt(r, tx, ty), look, run.m.cart.chr);
    writeFileSync(`out/levels/room-${b.room}.png`, encodePng(pixels, width, height, 1));
    console.log(`room ${b.room} (mission ${b.mission}): look at ${b.from + 600}, slots ${look.slots.map((x) => x.toString(16)).join(' ')}`);
  }
} else if (import.meta.url === `file://${process.argv[1]}`) {
  const wanted = process.argv.slice(2).map(Number);
  const list = wanted.length ? wanted : [...new Set(PLAYED.map((p) => p.stage))];
  mkdirSync('out/levels', { recursive: true });
  const run = new Run();
  const chr = run.m.cart.chr;
  const looks = list.map((n) => ({ n, f: Number(process.env.LOOK_AT ?? PLAYED.find((p) => p.stage === n)?.look) })).sort((p, q) => p.f - q.f);
  for (const { n, f } of looks) {
    const played = PLAYED.find((p) => p.stage === n);
    const look = lookAt(run, f);
    const s = stage(n, played?.columns);
    const { pixels, width, height } = drawStage(s, look, chr);
    writeFileSync(`out/levels/${n}.png`, encodePng(pixels, width, height, 1));
    console.log(`stage ${n}: ${width}x${height}, look at ${f}, slots ${look.slots.map((x) => x.toString(16)).join(' ')}`);
  }
}
