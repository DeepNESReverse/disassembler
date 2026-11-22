/**
 * The decoded maps against the game, tile by tile, on frames of the run (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/check.ts [step]
 *   EXAMPLES=1: a few mismatches per section; DUMP=1: all; FROM= / TO=: the frames; SEC=<hex>: one.
 *
 * In play (`$18` = 5, `$4C` = 8), each field line (0-191) whose world row starts a tile is looked up
 * in the nametable the PPU drew it from (machine.ts lineX/lineY) at two points near a tile's corners
 * and compared with the decoded map (level.ts) at the camera (`$82:$81` x, `$85:$84` y) + the screen
 * place. The scroll a line is drawn with is the camera's of the frame before, so the line's world
 * place is the camera moved by however far the scroll is from it (`near`). A mismatch is tagged with
 * the instruction that last wrote the nametable byte (the NMI's buffer copy at `$D25B`/`$D220` traced
 * back to the instruction that filled the buffer byte).
 */
import { runNear } from './state-cache.ts';
import { decodeMap, pairOfPart, section, type MapData } from './level.ts';

const step = Number(process.argv[2] || 1);
const BOTTOM = Number(process.env.BOTTOM ?? 192);

const run = runNear(Math.max(1, Number(process.env.FROM ?? 700) - 1));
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
const COPY = new Set([0xd25b, 0xd220, 0xd18c, 0xd1ae, 0xd1da]);
m.hooks.write = (a, v) => {
  if (a < 0x800) ramWriter[a] = curPc;
  if (a !== 0x2007) return;
  const at = m.vramAddress;
  if (at < 0x2000 || at >= 0x3000) return;
  writer[ppu.bank((at >> 10) & 3) + (at & 0x3ff)] = COPY.has(curPc) && lastRead >= 0 ? ramWriter[lastRead] : curPc;
  void v;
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

const maps = new Map<string, MapData>();
export function mapOf(ram: Uint8Array): { key: string; map: MapData } | null {
  const s = ram[0x63a];
  const part = ram[0x53];
  if (!s || s >= 0x33 || part > 0x16) return null;
  const p = pairOfPart(part);
  const key = s.toString(16).padStart(2, '0');
  if (!maps.has(key)) maps.set(key, decodeMap(section(s, p), p));
  return { key, map: maps.get(key)! };
}

const near = (d: number, n: number) => ((((d % n) + n + n / 2) % n) - n / 2);

const DUMP = !!process.env.DUMP;
type Stat = { frames: number; tiles: number; bad: number; badFrames: number; kinds: Map<string, number>; spots: Map<string, number>; examples: string[] };
const stats = new Map<string, Stat>();
const hx = (n: number) => (n < 0 ? '-' : n.toString(16).toUpperCase());
for (let f = Number(process.env.FROM ?? 700); f < Number(process.env.TO ?? run.pads.length); f += step) {
  run.to(f);
  if (m.ram[0x18] !== 5 || m.ram[0x4c] !== 8) continue;
  const got = mapOf(m.ram);
  if (!got || (process.env.SEC && got.key !== process.env.SEC)) continue;
  const { key, map } = got;
  if ((m.lineMask[100] & 0x08) === 0) continue;
  let s = stats.get(key);
  if (!s) stats.set(key, (s = { frames: 0, tiles: 0, bad: 0, badFrames: 0, kinds: new Map(), spots: new Map(), examples: [] }));
  s.frames++;
  const camX = m.ram[0x81] | (m.ram[0x82] << 8);
  const camY = m.ram[0x84] | (m.ram[0x85] << 8);
  let badHere = 0;
  for (let line = 0; line + 8 <= BOTTOM; line++) {
    const wx = camX + near(m.lineX[line] - camX, 256);
    const y0 = camY + line;
    const wy = y0 + near(m.lineY[line] - y0, 240);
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
      const meta = map.meta[(ty >> 1) * (map.w / 2) + (tx >> 1)];
      const text = `f${f} (${tx},${ty}) at ${sx},${line} shows ${hx(a.tile)}/${a.palette} map ${hx(want)}/${group} meta ${hx(meta)} by ${hx(a.by)}`;
      if (DUMP) console.log(text);
      else if (s.examples.length < 6) s.examples.push(text);
    }
  }
  if (badHere) s.badFrames++;
}
for (const [id, s] of [...stats].sort()) {
  const spots = [...s.spots].sort((p, q) => q[1] - p[1]).slice(0, 8).map(([k, n]) => `${k}×${n}`).join(' ');
  console.log(`section ${id}: ${s.frames} frames; ${s.badFrames} frames differ, ${s.bad} of ${s.tiles} tiles${s.bad ? `; most at ${spots}` : ''}`);
  for (const [k, n] of [...s.kinds].sort((p, q) => q[1] - p[1]).slice(0, 8)) console.log(`   ${n} ${k}`);
  if (process.env.EXAMPLES) for (const e of s.examples) console.log(`   ${e}`);
}
