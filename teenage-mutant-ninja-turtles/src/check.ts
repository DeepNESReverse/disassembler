/**
 * The decoded maps against the game, tile by tile, on frames of the run (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/check.ts [step]
 *   EXAMPLES=1: a few mismatches per map; DUMP=1: all; FROM= / TO=: the frames; MAP=<id>: one map.
 *
 * In play (`$34` = 6, `$5C` 0 or 1, the background on at line 100), each field line (8-191) whose world row
 * starts a tile is looked up in the nametable the PPU drew it from (machine.ts lineX/lineY) at two
 * points near a tile's corners and compared with the decoded map (level.ts tileAt) at the camera
 * (`$4F/$50` x, `$51/$52` y) + the screen place + `DY` lines (the game's scroll is the camera's
 * y - 4). A mismatch is tagged with the instruction that last wrote the nametable byte (the NMI's
 * buffer copy at `$C2D1` is traced back to the instruction that filled the buffer byte).
 */
import { Run } from './run.ts';
import { interior, overhead, tileAt, type MapDef } from './level.ts';

const step = Number(process.argv[2] || 1);
const DY = Number(process.env.DY ?? 4);
const TOP = Number(process.env.TOP ?? 8);
const BOTTOM = Number(process.env.BOTTOM ?? 192);

const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };
const nt = new Uint8Array(0x1000);
const writer = new Int32Array(0x1000).fill(-1);
const ntWriter = new Int32Array(0x1000);
let curPc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (pc) => {
  curPc = pc;
  exec?.(pc);
};
const ramWriter = new Int32Array(0x800).fill(-1);
let lastRead = -1;
const read = m.hooks.read;
m.hooks.read = (a, v) => {
  read?.(a, v);
  if (a < 0x800) lastRead = a;
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a < 0x800) ramWriter[a] = curPc;
  if (a !== 0x2007) return;
  const at = m.vramAddress;
  if (at < 0x2000 || at >= 0x3000) return;
  writer[ppu.bank((at >> 10) & 3) + (at & 0x3ff)] = curPc === 0xc2d1 && lastRead >= 0 ? ramWriter[lastRead] : curPc;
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

const maps = new Map<string, MapDef>();
export function mapOf(ram: Uint8Array): MapDef | null {
  const a = ram[0x48];
  const inside = ram[0x5c];
  const i = ram[0x5d];
  if (a > 5 || inside > 1) return null;
  const key = `${a}/${inside}/${i}`;
  if (!maps.has(key)) {
    try {
      maps.set(key, inside ? interior(a, i) : overhead(i));
    } catch {
      return null;
    }
  }
  return maps.get(key)!;
}

/**
 * The world place line `line`'s first pixel shows: the camera + the line - DY, moved by however far
 * the scroll the PPU drew with is from the camera (the NMI sets the scroll from the camera before
 * the frame's work moves it: a line's nametable x is the world's modulo 256, its y modulo 240).
 */
export function worldOf(line: number, camX: number, camY: number) {
  const near = (d: number, n: number) => ((((d % n) + n + n / 2) % n) - n / 2);
  const x = camX + near(m.lineX[line] - camX, 256);
  const y0 = camY + line - DY;
  const y = y0 + near(m.lineY[line] - y0, 240);
  return { x, y };
}

const DUMP = !!process.env.DUMP;
type Stat = { frames: number; skipped: number; tiles: number; bad: number; badFrames: number; kinds: Map<string, number>; spots: Map<string, number>; examples: string[] };
const stats = new Map<string, Stat>();
const hx = (n: number) => (n < 0 ? '-' : n.toString(16).toUpperCase());
for (let f = Number(process.env.FROM ?? 100); f < Number(process.env.TO ?? run.pads.length); f += step) {
  run.to(f);
  if (m.ram[0x34] !== 6) continue; // the game's mode: 6 in play (3-5 the area being built, faded in)
  const map = mapOf(m.ram);
  if (!map || (process.env.MAP && map.id !== process.env.MAP)) continue;
  let s = stats.get(map.id);
  if (!s) stats.set(map.id, (s = { frames: 0, skipped: 0, tiles: 0, bad: 0, badFrames: 0, kinds: new Map(), spots: new Map(), examples: [] }));
  if ((m.lineMask[100] & 0x08) === 0) {
    s.skipped++;
    continue;
  }
  s.frames++;
  const camX = m.ram[0x4f] | (m.ram[0x50] << 8);
  const camY = m.ram[0x51] | (m.ram[0x52] << 8);
  let badHere = 0;
  for (let line = TOP; line + 8 <= BOTTOM; line++) {
    const w = worldOf(line, camX, camY);
    if (w.y % 8 || w.y < 0) continue;
    let same = true;
    for (let k = 1; k < 8 && same; k++) same = m.lineX[line + k] === m.lineX[line] && m.lineY[line + k] % 240 === (m.lineY[line] + k) % 240;
    if (!same) continue;
    const ty = w.y / 8;
    for (let tx = Math.ceil(w.x / 8); tx * 8 - w.x + 8 <= 256; tx++) {
      const sx = tx * 8 - w.x;
      if (sx < 8 && (m.lineMask[line] & 0x02) === 0) continue;
      const want = tileAt(map, tx, ty);
      if (!want) continue;
      s.tiles++;
      const a = shownAt(sx, line);
      const b = shownAt(sx + 7, line + 7);
      if (a.tile === want.tile && a.palette === want.group && b.tile === a.tile && b.palette === a.palette) continue;
      s.bad++;
      badHere++;
      const what = a.tile !== want.tile ? `tile by ${hx(a.by)}` : `palette by ${hx(a.attrBy)}`;
      const kind = `${sx < 8 || sx >= 240 ? 'edge' : 'inside'} ${what}`;
      s.kinds.set(kind, (s.kinds.get(kind) ?? 0) + 1);
      const key = `${tx},${ty}`;
      s.spots.set(key, (s.spots.get(key) ?? 0) + 1);
      const text = `f${f} (${tx},${ty}) at ${sx},${line} shows ${hx(a.tile)}/${a.palette} map ${hx(want.tile)}/${want.group} block ${hx(want.block)} screen ${hx(want.screen)} by ${hx(a.by)}`;
      if (DUMP) console.log(text);
      else if (s.examples.length < 6) s.examples.push(text);
    }
  }
  if (badHere) s.badFrames++;
}
for (const [id, s] of stats) {
  const spots = [...s.spots].sort((p, q) => q[1] - p[1]).slice(0, 8).map(([k, n]) => `${k}×${n}`).join(' ');
  console.log(`${id}: ${s.frames} frames (${s.skipped} skipped); ${s.badFrames} frames differ, ${s.bad} of ${s.tiles} tiles${s.bad ? `; most at ${spots}` : ''}`);
  for (const [k, n] of [...s.kinds].sort((p, q) => q[1] - p[1]).slice(0, 8)) console.log(`   ${n} ${k}`);
  if (process.env.EXAMPLES) for (const e of s.examples) console.log(`   ${e}`);
}
