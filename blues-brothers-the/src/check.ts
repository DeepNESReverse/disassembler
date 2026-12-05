/**
 * The decoded chapters against the game, tile by tile, on every frame of the run (STATUS §4).
 *   node --experimental-strip-types --no-warnings src/check.ts [step]
 *   EXAMPLES=1: a few mismatches per chapter; DUMP=1: all; FROM= / TO=: the frames; CHAPTER=1-5: one.
 *
 * The picture after movie frame f is drawn from the RAM after frame f − 1 (scroll-cells.ts): the
 * chapter `$37`, the camera x `$07:$08` and y `$09:$0A` (world pixels), and the play flag `$1A` = 7
 * (play-cell.ts: 7 from the chapter loader `$B4FD` until the chapter ends, 0 on the title, the cards
 * and "NOT BAD BUT…"). On such frames, with the background on, every field line whose nametable row
 * starts a tile is looked up in the nametable the PPU drew it from (machine.ts lineX/lineY) at two
 * points near a tile's corners (1,1 and 6,6) and compared with the decoded map (level.ts) at the
 * camera + the screen place. A line's world place is the camera moved by however far its scroll is
 * from camera mod 512 / mod 240 — and the frames whose line 0 is not exactly there are counted.
 * A mismatch is tagged with the instruction that wrote the nametable byte (the NMI's copies out of
 * the RAM buffers traced back to the instruction that filled the buffer byte).
 */
import { Run } from '../libs/kit/src/run.ts';
import { CHAPTERS, decodeMap, type MapData } from './level.ts';
import { cameraOf, shownCamera } from './camera.ts';

const step = Number(process.argv[2] || 1);
const FROM = Number(process.env.FROM ?? 2);
const TO = Number(process.env.TO ?? 13208);
const run = new Run();
const m = run.m;
run.to(FROM - 1);
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number; v: number };
const nt = new Uint8Array(0x1000);
const writer = new Int32Array(0x1000).fill(-1);
const ntWriter = new Int32Array(0x1000);
let curPc = 0;
m.hooks.exec = (pc) => (curPc = pc);
const ramWriter = new Int32Array(0x800).fill(-1);
let lastRead = -1;
m.hooks.read = (a) => {
  if (a < 0x800) lastRead = a;
};
// The NMI's copies to `$2007` out of the RAM buffers (bank 5 `$B700`-`$BC00`) write what the main
// loop put there: the buffer byte's own writer counts.
const isCopy = (pc: number) => pc >= 0xb700 && pc < 0xbc00;
m.hooks.write = (a) => {
  if (a < 0x800) ramWriter[a] = curPc;
  if (a !== 0x2007) return;
  const at = ppu.v & 0x3fff;
  if (at < 0x2000 || at >= 0x3000) return;
  // A value loaded from RAM (the column/row/attribute buffers `$0300`-`$03A3`): its writer counts.
  writer[ppu.bank((at >> 10) & 3) + (at & 0x3ff)] = isCopy(curPc) && lastRead >= 0 ? ramWriter[lastRead] : curPc;
};
// The nametables as they were in the middle of the picture (nothing writes them while it is drawn).
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 120)
    for (let n = 0; n < 4; n++) {
      nt.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
      ntWriter.set(writer.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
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

const maps: MapData[] = CHAPTERS.map(decodeMap);
const near = (d: number, n: number) => ((((d % n) + n + n / 2) % n) - n / 2);
const DUMP = !!process.env.DUMP;
const ONLY = process.env.CHAPTER ? Number(process.env.CHAPTER) - 1 : -1;
type Stat = { frames: number; tiles: number; bad: number; badFrames: number; offCamera: number; kinds: Map<string, number>; spots: Map<string, number>; examples: string[] };
const stats = new Map<number, Stat>();
const hx = (n: number) => (n < 0 ? '-' : n.toString(16).toUpperCase());
let prev2 = m.ram.slice();
let prev = m.ram.slice();
let skipped = 0;
let spikes = 0;
for (let f = FROM; f <= TO; f += step) {
  if (step > 1) {
    run.to(f - 2);
    prev2 = m.ram.slice();
    run.to(f - 1);
    prev = m.ram.slice();
  }
  run.to(f);
  const r = prev;
  const r2 = prev2;
  prev2 = prev;
  prev = m.ram.slice();
  const ch = r[0x37];
  if (r[0x1a] !== 7 || ch > 4 || (ONLY >= 0 && ch !== ONLY)) continue;
  if ((m.lineMask[120] & 0x08) === 0) {
    skipped++;
    continue;
  }
  const map = maps[ch];
  let s = stats.get(ch);
  if (!s) stats.set(ch, (s = { frames: 0, tiles: 0, bad: 0, badFrames: 0, offCamera: 0, kinds: new Map(), spots: new Map(), examples: [] }));
  s.frames++;
  const raw = cameraOf(r);
  if (m.lineX[0] !== raw.x % 512 || m.lineY[0] !== raw.y % 240) s.offCamera++;
  const cam = shownCamera(m.lineX[0], m.lineY[0], cameraOf(r2), raw, cameraOf(m.ram));
  if (cam.spike) spikes++;
  const camX = cam.x;
  const camY = cam.y;
  let badHere = 0;
  for (let line = 0; line + 8 <= 240; line++) {
    if (m.lineY[line] % 8) continue;
    let same = true;
    for (let k = 1; k < 8 && same; k++) same = m.lineX[line + k] === m.lineX[line] && m.lineY[line + k] === m.lineY[line] + k;
    if (!same) continue;
    const wx = camX + near(m.lineX[line] - (camX % 512), 512);
    const wy = camY + line + near(m.lineY[line] - line - (camY % 240), 480);
    const ty = wy >> 3;
    if (ty < 0 || ty >= map.h) continue;
    for (let tx = Math.ceil(wx / 8); tx * 8 - wx + 8 <= 256; tx++) {
      const sx = tx * 8 - wx;
      if (sx < 8 && (m.lineMask[line] & 0x02) === 0) continue;
      if (tx < 0 || tx >= map.w) continue;
      const want = map.tiles[ty * map.w + tx];
      const group = map.pal[ty * map.w + tx];
      s.tiles++;
      const a = shownAt(sx + 1, line + 1);
      const b = shownAt(sx + 6, line + 6);
      if (a.tile === want && a.palette === group && b.tile === a.tile && b.palette === a.palette) continue;
      s.bad++;
      badHere++;
      // The view is 240 lines and the nametable 15 metatile rows: when the camera y is not a multiple
      // of 16 the view shows 16 metatile rows, the top one and the bottom one in the same nametable
      // row (each its own tile row of it, but one attribute quadrant): the game has written the
      // tiles or the palette of the world row 240 px away there.
      const away = [ty - 30, ty + 30].filter((t) => t >= 0 && t < map.h);
      const sharedTile = a.tile !== want && away.some((t) => map.tiles[t * map.w + tx] === a.tile);
      const sharedPal = a.tile === want && a.palette !== group && away.some((t) => map.pal[t * map.w + tx] === a.palette);
      const what = sharedTile ? 'tile of the row 240 px away' : sharedPal ? 'palette of the row 240 px away' : a.tile !== want ? `tile by ${hx(a.by)}` : `palette by ${hx(a.attrBy)}`;
      const kind = `${sx < 8 || sx >= 248 ? 'edge' : line < 8 || line >= 232 ? 'top/bottom' : 'inside'} ${what}`;
      s.kinds.set(kind, (s.kinds.get(kind) ?? 0) + 1);
      const k2 = `${tx},${ty}`;
      s.spots.set(k2, (s.spots.get(k2) ?? 0) + 1);
      const text = `f${f} (${tx},${ty}) at ${sx},${line} shows ${hx(a.tile)}/${a.palette} map ${hx(want)}/${group} by ${hx(a.by)}/${hx(a.attrBy)}`;
      if (DUMP) console.log(text);
      else if (s.examples.length < 8) s.examples.push(text);
    }
  }
  if (badHere) s.badFrames++;
}
console.log(`frames in play with the background off (fades, skipped): ${skipped}; camera one-frame jumps passed over: ${spikes}`);
for (const [ch, s] of [...stats].sort((p, q) => p[0] - q[0])) {
  const spots = [...s.spots].sort((p, q) => q[1] - p[1]).slice(0, 8).map(([k, n]) => `${k}×${n}`).join(' ');
  console.log(`${CHAPTERS[ch].title}: ${s.frames} frames (${s.offCamera} with the scroll off the camera); ${s.badFrames} frames differ, ${s.bad} of ${s.tiles} tiles${s.bad ? `; most at ${spots}` : ''}`);
  const unexplained = [...s.kinds].filter(([k]) => !k.includes('240 px away')).reduce((a, [, n]) => a + n, 0);
  console.log(`   unexplained: ${unexplained}`);
  for (const [k, n] of [...s.kinds].sort((p, q) => q[1] - p[1]).slice(0, 8)) console.log(`   ${n} ${k}`);
  if (process.env.EXAMPLES) for (const e of s.examples) console.log(`   ${e}`);
}
