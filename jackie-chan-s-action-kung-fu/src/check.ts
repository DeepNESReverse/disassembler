/**
 * The decoded areas against the game, tile by tile, on frames of the run (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/check.ts [step]
 *   EXAMPLES=1: a few mismatches per area; DUMP=1: all; FROM= / TO=: the frames; PIECE=<id>: one (level.ts pieces: `0b`, `0b-2`, …).
 *
 * The piece on screen is the one whose layout the RAM holds (`pieceOf`). With
 * the picture on (PPUMASK bit 3), each field line (0-191) whose world row starts a tile is looked up
 * in the nametable the PPU drew it from (machine.ts lineX/lineY) at two points near a tile's corners
 * and compared with the decoded map (level.ts) at the camera (`$7A:$5F` x, `$7B:$63` y, 256-px pages) + the
 * screen place. The scroll a line is drawn with may be a frame from the camera cells, so the line's
 * world place is the camera moved by however far the scroll is from it (`near`). A mismatch is
 * tagged with the instruction that last wrote the nametable byte (the NMI's copy of the `$0300`
 * buffer at `$E0EB`/`$BCAD` traced back to the instruction that filled the buffer byte).
 */
import { runNear } from './state-cache.ts';
import { decodeMap, pieces, type Header, type MapData, type Piece } from './level.ts';

const step = Number(process.argv[2] || 1);
const BOTTOM = Number(process.env.BOTTOM ?? 192);

const run = runNear(Math.max(1, Number(process.env.FROM ?? 40) - 1));
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };
const nt = new Uint8Array(0x1000);
const writer = new Int32Array(0x1000).fill(-1);
const ntWriter = new Int32Array(0x1000);
let curPc = 0;
m.hooks.exec = (pc) => {
  curPc = pc;
};
const ramWriter = new Int32Array(0x800).fill(-1);
let lastRead = -1;
m.hooks.read = (a) => {
  if (a < 0x800) lastRead = a;
};
const COPY = new Set([0xe0eb, 0xbcad]);
m.hooks.write = (a) => {
  if (a < 0x800) ramWriter[a] = curPc;
  if (a !== 0x2007) return;
  const at = m.vramAddress;
  if (at < 0x2000 || at >= 0x3000) return;
  writer[ppu.bank((at >> 10) & 3) + (at & 0x3ff)] = COPY.has(curPc) && lastRead >= 0 ? ramWriter[lastRead] : curPc;
};
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 100) {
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

const all = pieces();
const maps = new Map<string, MapData>();
/**
 * The piece on screen: the one whose layout the RAM holds (`$21/$22`, set by the area loader and by
 * a section switch), in the bank `$87` with the blocks `$7F/$80`; the title and the stage card have
 * no piece. Restart areas reuse a layout: the first piece with it is taken.
 */
export function pieceOf(ram: Uint8Array): Piece | null {
  const layout = ram[0x21] | (ram[0x22] << 8);
  const blocks = ram[0x7f] | (ram[0x80] << 8);
  return all.find((p) => p.h.bank === ram[0x87] && p.h.layout === layout && p.h.blocks === blocks) ?? null;
}
export function mapOf(h: Header) {
  const k = `${h.bank} ${h.layout} ${h.blocks}`;
  if (!maps.has(k)) maps.set(k, decodeMap(h, h.lastPage + 1, h.vertical));
  return maps.get(k)!;
}

const near = (d: number, n: number) => ((((d % n) + n + n / 2) % n) - n / 2);

const DUMP = !!process.env.DUMP;
type Stat = { frames: number; tiles: number; bad: number; badFrames: number; kinds: Map<string, number>; spots: Map<string, number>; examples: string[] };
const stats = new Map<string, Stat>();
const hx = (n: number) => (n < 0 ? '-' : n.toString(16).toUpperCase());
for (let f = Number(process.env.FROM ?? 40); f < Number(process.env.TO ?? run.pads.length); f += step) {
  run.to(f - 1);
  // A vertical area's picture is drawn with the camera as the frame before left it: the nametable
  // row a world row lands in changes when the camera crosses a 256-px page, so the line's world y is
  // that camera's + the line, not anything read back from the scroll (STATUS §5).
  const prevY = m.ram[0x7b] * 256 + m.ram[0x63];
  run.to(f);
  const piece = pieceOf(m.ram);
  if (!piece) continue;
  const h = piece.h;
  const key = piece.id;
  if (process.env.PIECE && key !== process.env.PIECE) continue;
  if ((m.lineMask[100] & 0x08) === 0) continue;
  const map = mapOf(h);
  let s = stats.get(key);
  if (!s) stats.set(key, (s = { frames: 0, tiles: 0, bad: 0, badFrames: 0, kinds: new Map(), spots: new Map(), examples: [] }));
  s.frames++;
  const camX = h.vertical ? 0 : ((m.ram[0x7a] << 24) >> 16) + m.ram[0x5f];
  const camY = h.vertical ? m.ram[0x7b] * 256 + m.ram[0x63] : 0;
  let badHere = 0;
  for (let line = 0; line + 8 <= BOTTOM; line++) {
    const wx = camX + near(m.lineX[line] - camX, 256);
    const y0 = camY + line;
    const wy = h.vertical ? prevY + line : m.lineY[line] % 240;
    if (wy % 8 || wy < 0) continue;
    let same = true;
    for (let k = 1; k < 8 && same; k++) same = m.lineX[line + k] === m.lineX[line] && m.lineY[line + k] % 240 === (m.lineY[line] + k) % 240;
    if (!same) continue;
    const ty = wy / 8;
    if (ty >= map.h) continue;
    for (let tx = Math.ceil(wx / 8); tx * 8 - wx + 8 <= 256; tx++) {
      const sx = tx * 8 - wx;
      if (sx < 8 && (m.lineMask[line] & 0x02) === 0) continue;
      if (tx < 0 || tx >= map.w) continue;
      const want = map.tiles[ty * map.w + tx];
      const group = map.pal[(ty >> 1) * (map.w / 2) + (tx >> 1)];
      s.tiles++;
      const a = shownAt(sx, line);
      const b = shownAt(sx + 7, line + 7);
      if (a.tile === want && a.palette === group && b.tile === a.tile && b.palette === a.palette) continue;
      s.bad++;
      badHere++;
      const what = a.tile !== want ? `tile by ${hx(a.by)}` : `palette by ${hx(a.attrBy)}`;
      const kind = `${sx < 8 || sx >= 240 ? 'edge' : 'inside'} ${what}`;
      s.kinds.set(kind, (s.kinds.get(kind) ?? 0) + 1);
      const k2 = `${tx},${ty}`;
      s.spots.set(k2, (s.spots.get(k2) ?? 0) + 1);
      const text = `f${f} (${tx},${ty}) at ${sx},${line} shows ${hx(a.tile)}/${a.palette} map ${hx(want)}/${group} by ${hx(a.by)}`;
      if (DUMP) console.log(text);
      else if (s.examples.length < 6) s.examples.push(text);
    }
  }
  if (badHere) s.badFrames++;
}
for (const [id, s] of [...stats].sort()) {
  const spots = [...s.spots].sort((p, q) => q[1] - p[1]).slice(0, 8).map(([k, n]) => `${k}×${n}`).join(' ');
  console.log(`piece ${id}: ${s.frames} frames; ${s.badFrames} frames differ, ${s.bad} of ${s.tiles} tiles${s.bad ? `; most at ${spots}` : ''}`);
  for (const [k, n] of [...s.kinds].sort((p, q) => q[1] - p[1]).slice(0, 8)) console.log(`   ${n} ${k}`);
  if (process.env.EXAMPLES) for (const e of s.examples) console.log(`   ${e}`);
}
