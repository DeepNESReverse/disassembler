/**
 * The decoded areas against the game, tile by tile, on frames of the run (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/check.ts [step]
 *   EXAMPLES=1: a few mismatches per area; DUMP=1: all of them; FROM= / TO=: the frames.
 *
 * The area is the last header `$D903` loaded; a frame is checked while the game plays (`$40` = 4)
 * with rendering on. The camera (camera.ts): `$13:$10`, `$19` × 240 + `$16` and the first line's
 * scroll. Every tile of the screen is looked up in the nametable the PPU drew it from (machine.ts
 * lineX/lineY per line) at two points near its corners and compared with the decoded area's at the
 * camera + its screen position: tile number and palette. A mismatch is tagged with the instruction
 * that last wrote the nametable byte.
 */
import { readFileSync } from 'node:fs';
import { Run } from './run.ts';
import { area, block, screenBlock, type Area } from './level.ts';
import { cameraOf } from './camera.ts';

const step = Number(process.argv[2] || 1);
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };
const nt = new Uint8Array(0x1000);
const writer = new Int32Array(0x1000).fill(-1);
const ntWriter = new Int32Array(0x1000);
let curPc = 0;
let header = -1;
const cpu = m.nes.cpu as unknown as { a: number; y: number };
const exec = m.hooks.exec;
m.hooks.exec = (pc) => {
  curPc = pc;
  if (pc === 0xd903) header = cpu.a | (cpu.y << 8);
  exec?.(pc);
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a !== 0x2007) return;
  const at = m.vramAddress;
  if (at < 0x2000 || at >= 0x3000) return;
  writer[ppu.bank((at >> 10) & 3) + (at & 0x3ff)] = curPc;
};
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 239) {
    for (let n = 0; n < 4; n++) {
      nt.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
      ntWriter.set(writer.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
    }
  }
};

export function shownAt(sx: number, sy: number) {
  const px = (m.lineX[sy] + sx) & 511;
  const py = m.lineY[sy] % 480;
  const n = (px >> 8) | (py >= 240 ? 2 : 0);
  const col = (px & 255) >> 3;
  const row = (py % 240) >> 3;
  const tile = nt[n * 0x400 + row * 32 + col];
  const attr = nt[n * 0x400 + 0x3c0 + (row >> 2) * 8 + (col >> 2)];
  const palette = (attr >> ((((row >> 1) & 1) << 2) | (((col >> 1) & 1) << 1))) & 3;
  return { tile, palette, by: ntWriter[n * 0x400 + row * 32 + col], attrBy: ntWriter[n * 0x400 + 0x3c0 + (row >> 2) * 8 + (col >> 2)] };
}

/** The block list's places in the run (src/experiments/list-places.ts): "col,row" in 16 px, row 16 g + r. */
const places: Record<string, Record<string, number>> = JSON.parse(readFileSync('out/levels/list-places.json', 'utf8'));

/** The decoded tile at world tile (tx, ty) of an area, with the block list where the run laid it. */
function tileAt(a: Area, list: Map<string, number>, tx: number, ty: number) {
  const cell = Math.floor(ty / 30) * 8 + Math.floor(tx / 32);
  if (tx < 0 || ty < 0 || tx >= 256 || ty >= 240 || a.cells[cell] < 0) return undefined;
  const c = (tx % 32) >> 1;
  const r = (ty % 30) >> 1;
  const b = list.get(`${tx >> 1},${Math.floor(ty / 30) * 16 + r}`) ?? screenBlock(a.cells[cell], c, r);
  const { tiles, palette } = block(a.set, b);
  return { tile: tiles[(tx & 1) | ((ty & 1) << 1)], palette, block: b };
}

const DUMP = !!process.env.DUMP;
type Stat = { frames: number; tiles: number; bad: number; badFrames: number; kinds: Map<string, number>; examples: string[] };
const stats = new Map<number, Stat>();
const hx = (n: number) => (n < 0 ? '-' : n.toString(16).toUpperCase());
const areas = new Map<number, { a: Area; list: Map<string, number> }>();
for (let f = Number(process.env.FROM ?? 100); f < Number(process.env.TO ?? run.pads.length); f += step) {
  run.to(f);
  if (m.ram[0x40] !== 4 || header < 0xb9b5 || header >= 0xbd6b || header === 0xbd07) continue;
  if ((m.lineMask[120] & 0x08) === 0) continue;
  if (!areas.has(header)) {
    const a = area(header);
    areas.set(header, { a, list: new Map(Object.entries(places[header.toString(16).padStart(4, '0')] ?? {})) });
  }
  const { a, list } = areas.get(header)!;
  let s = stats.get(header);
  if (!s) stats.set(header, (s = { frames: 0, tiles: 0, bad: 0, badFrames: 0, kinds: new Map(), examples: [] }));
  const cam = cameraOf(m);
  s.frames++;
  let badHere = 0;
  for (let ty = Math.ceil(cam.y / 8); ty * 8 - cam.y + 8 <= 240; ty++) {
    const line = ty * 8 - cam.y;
    let same = true;
    for (let k = 1; k < 8 && same; k++) same = m.lineX[line + k] === m.lineX[line] && m.lineY[line + k] % 240 === (m.lineY[line] + k) % 240;
    if (!same) continue;
    for (let tx = Math.ceil(cam.x / 8); tx * 8 - cam.x + 8 <= 256; tx++) {
      const sx = tx * 8 - cam.x;
      if (sx < 8 && (m.lineMask[line] & 0x02) === 0) continue;
      const want = tileAt(a, list, tx, ty);
      if (!want) continue;
      s.tiles++;
      const p = shownAt(sx, line);
      const q = shownAt(sx + 7, line + 7);
      if (p.tile === want.tile && p.palette === want.palette && q.tile === p.tile && q.palette === p.palette) continue;
      s.bad++;
      badHere++;
      const what = p.tile !== want.tile ? `tile by ${hx(p.by)}` : `palette by ${hx(p.attrBy)}`;
      const kind = `${sx < 8 || sx >= 240 || line < 8 || line >= 224 ? 'edge' : 'inside'} ${what}`;
      s.kinds.set(kind, (s.kinds.get(kind) ?? 0) + 1);
      const text = `f${f} (${tx},${ty}) at ${sx},${line} shows ${hx(p.tile)}/${p.palette} map ${hx(want.tile)}/${want.palette} block ${hx(want.block)} by ${hx(p.by)}`;
      if (DUMP) console.log(text);
      else if (s.examples.length < 6) s.examples.push(text);
    }
  }
  if (badHere) s.badFrames++;
}
for (const [h, s] of stats) {
  console.log(`area $${h.toString(16)}: ${s.frames} frames; ${s.badFrames} frames differ, ${s.bad} of ${s.tiles} tiles`);
  for (const [k, n] of [...s.kinds].sort((p, q) => q[1] - p[1]).slice(0, 6)) console.log(`   ${n} ${k}`);
  if (process.env.EXAMPLES) for (const e of s.examples) console.log(`   ${e}`);
}
