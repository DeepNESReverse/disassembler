/**
 * feos, Alyosha and Samsara's TAS packed for the maps' page, from this NES's replay of it (in step
 * with FCEUX, STATUS §3).
 *   node --experimental-strip-types --no-warnings src/take-pack.ts [--until F]
 *
 * Per movie frame f, the state the page draws the game's frame from, taken as line 240 starts (the
 * frame just drawn; the NMI that follows uploads the next one's sprites, tiles and palette):
 *   0 the page level (maps.json's entry, 1-based; 0 off a map)   1 shown: 1 while the frame lies on
 *   that map   2-3 x (u16), 4-5 y (i16): the frame's top-left on the map, the camera `$87-$8A` as the
 *   frame before left it (STATUS §4)   6 the field's first line (the status bar above it is left out)
 *   7 how many of the field's sampled pixels agree with the map, in percent
 *   16-271 the sprite memory   272-303 the palette   304-2351 the two nametables (AxROM: one screen
 *   at a time, `page` picks it)   2352-10543 the CHR RAM
 *   10544 + line: per line 0-239 its scroll x (0-255), 10784 + line its row (0-239), 11024 + line
 *   PPUCTRL, 11264 + line PPUMASK with the nametable page in bit 0 (the greyscale bit, unused here)
 * and the frame's sound-chip writes (u8 register - $4000, u8 value; the owner bits 0: not split).
 *
 * Out: out/levels/take.bin.gz — "BTTK", u32 frames - 1, u16 state size, then per frame: u16 count,
 * count × (u16 index, u8 value) changed since the frame before; u16 writes, writes × 2 bytes.
 * And out/levels/tas.json: the toad's path per page level (`src/trail.ts`).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { mapOf } from './maps.ts';
import { readFileSync } from 'node:fs';
import { CHR, CTRL, FIELD_TOP, LINE_MASK, MAP, NT, OAM, PAL, SIZE, X, Y, AGREE } from './take-pack-layout.ts';

const args = process.argv.slice(2);
const until = args.includes('--until') ? Number(args[args.indexOf('--until') + 1]) : Infinity;
const MAPS: { n: number; id: number; room: number | null; w: number }[] = JSON.parse(readFileSync('out/levels/maps.json', 'utf8')).levels;

const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as {
  scanline(l: number): void;
  vram: Uint8Array;
  palette: Uint8Array;
  chr: Uint8Array;
  pixels: Uint32Array;
  sprites: Uint32Array;
};
const mapper = m.nes.mapper as unknown as { mirroring: string };
const state = new Uint8Array(SIZE);
const page = new Uint8Array(240);
const pixels = new Uint32Array(256 * 240);
const sprites = new Uint32Array(256 * 240);
let snapped = false;
const scan = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  if (line < 240) page[line] = mapper.mirroring === 'single1' ? 1 : 0;
  if (line === 240) {
    state.set((m.ppu as unknown as { oam: Uint8Array }).oam, OAM);
    for (let i = 0; i < 32; i++) state[PAL + i] = ppu.palette[(i & 0x13) === 0x10 ? i & 0x0f : i];
    state.set(ppu.vram.subarray(0, 0x800), NT);
    state.set(ppu.chr.subarray(0, 0x2000), CHR);
    for (let l = 0; l < 240; l++) {
      state[X + l] = m.lineX[l] & 255;
      state[Y + l] = m.lineY[l] % 240;
      state[CTRL + l] = m.lineCtrl[l];
      state[LINE_MASK + l] = (m.lineMask[l] & 0xfe) | page[l];
    }
    pixels.set(ppu.pixels);
    sprites.set(ppu.sprites);
    snapped = true;
  }
  scan(line);
};
const writes: number[] = [];
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a >= 0x4000 && a <= 0x4013) writes.push(a - 0x4000, v);
  else if (a === 0x4015 || a === 0x4017) writes.push(a - 0x4000, v);
};

const chunks: Uint8Array[] = [];
let chunk = new Uint8Array(1 << 20);
let used = 0;
const push = (...bytes: number[]) => {
  for (const b of bytes) {
    if (used === chunk.length) {
      chunks.push(chunk);
      chunk = new Uint8Array(1 << 20);
      used = 0;
    }
    chunk[used++] = b;
  }
};
const u16 = (v: number) => push(v & 255, (v >> 8) & 255);
const end = Math.min(run.pads.length - 1, until);
for (const ch of 'BTTK') push(ch.charCodeAt(0));
push(end & 255, (end >> 8) & 255, (end >> 16) & 255, 0);
u16(SIZE);

const prev = new Uint8Array(SIZE);
let camX = 0;
let camY = 0;
const stats = new Map<number, { frames: number; shown: number; sum: number }>();
const t0 = Date.now();
for (let f = 0; f <= end; f++) {
  const px = camX;
  const py = camY;
  writes.length = 0;
  snapped = false;
  run.to(f);
  const r = m.ram;
  camX = r[0x87] | (r[0x88] << 8);
  camY = ((r[0x89] | (r[0x8a] << 8)) << 16) >> 16;
  const id = r[0x10];
  const room = id === 0x08 ? r[0xf0] + 1 : null;
  const entry = MAPS.find((e) => e.id === id && (room === null || e.room === room));
  // The camera x is signed (Wookie Hole stands at -4) but for the two levels wider than 32 768 px.
  if (!entry || entry.w < 0x8000) camX = (camX << 16) >> 16;
  // The field: the lines below the status bar — from the first line (16 and on) drawn from the other
  // nametable page or where the scroll breaks off the status bar's line-by-line rows (The
  // Revolution keeps both on one page).
  let top = 0;
  for (let l = 16; l < 120; l++) {
    const pageChange = (state[LINE_MASK + l] & 1) !== (state[LINE_MASK + 4] & 1);
    const rowBreak = m.lineY[l] !== m.lineY[l - 1] + 1 || m.lineX[l] !== m.lineX[l - 1];
    if ((pageChange || rowBreak) && state[LINE_MASK + l] & 0x08) {
      top = l;
      break;
    }
  }
  let agree = 0;
  let shown = 0;
  if (entry && snapped && state[LINE_MASK + 120] & 0x08) {
    const map = mapOf(id, room);
    let n = 0;
    let of = 0;
    for (let y = Math.max(top, 8); y < 240; y += 4)
      for (let x = 8; x < 256; x += 4) {
        if (sprites[y * 256 + x] < 0x1000000) continue;
        const c = map.at(px + x, py + y);
        if (c < 0) continue;
        of++;
        if ((pixels[y * 256 + x] & 0xffffff) === c) n++;
      }
    agree = of ? Math.round((100 * n) / of) : 0;
    shown = of > 200 && agree >= 50 ? 1 : 0;
  }
  state[0] = entry ? entry.n : 0;
  state[1] = shown;
  state[MAP] = px & 255;
  state[MAP + 1] = (px >> 8) & 255;
  state[MAP + 2] = py & 255;
  state[MAP + 3] = (py >> 8) & 255;
  state[FIELD_TOP] = top;
  state[AGREE] = agree;
  if (entry) {
    const key = MAPS.indexOf(entry);
    const s = stats.get(key) ?? { frames: 0, shown: 0, sum: 0 };
    s.frames++;
    s.shown += shown;
    s.sum += agree;
    stats.set(key, s);
  }
  const diff: number[] = [];
  for (let i = 0; i < SIZE; i++) if (state[i] !== prev[i]) diff.push(i);
  u16(diff.length);
  for (const i of diff) u16(i), push(state[i]);
  u16(writes.length / 2);
  for (const v of writes) push(v);
  prev.set(state);
  if (f % 5000 === 0) console.log(`frame ${f}: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
chunks.push(chunk.subarray(0, used));
const raw = Buffer.concat(chunks);
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/take.bin.gz', gzipSync(raw, { level: 9 }));
const report: Record<string, unknown>[] = [];
for (const [k, s] of [...stats].sort((a, b) => a[0] - b[0])) {
  const e = MAPS[k] as unknown as { label: string };
  report.push({ map: e.label, frames: s.frames, shown: s.shown, meanAgree: +(s.sum / s.frames).toFixed(1) });
}
writeFileSync('out/levels/take-agree.json', JSON.stringify(report, null, 1) + '\n');
console.log(report);
console.log(`${end + 1} frames, ${raw.length} bytes raw`);
