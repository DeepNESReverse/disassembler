/**
 * Lobsterzelda and feos's TAS packed for the maps' page, from this NES's replay of it (in step with
 * FCEUX, STATUS §3), with the field's place from src/maps.ts (out/levels/place.bin):
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 *
 * Per movie frame, the state the page draws the game's frame from (layout: take-pack-layout.ts): the
 * page level, shown, the field's place, PPUCTRL and PPUMASK (line 140), the field's first line and
 * nametable page, the field's scroll by lines, the sprite memory, the palette, the two nametable pages
 * and the 8 KB of CHR-RAM (the game unpacks its tiles there itself); and the frame's sound-chip writes
 * with their owner (STATUS §7): $40 the music's, $80 an effect's.
 *
 * Out: out/levels/take.bin.gz — "BDTK", u32 frames, u16 state size, then per frame: u16 count, count ×
 * (u16 index, u8 value) changed since the frame before; u16 writes, writes × (u8 register − $4000 |
 * owner, u8 value). And out/levels/tas.json: each toad's way per page level (the slot's x `$03EF/$03FE`
 * and the y of its feet, depth `$040D/$041C` − height `$042B/$043A`, where they fall on the field).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { camera } from './check.ts';
import { CHR, LAST, MAP, NT, OAM, PAL, RUNS, SCROLL, SIZE } from './take-pack-layout.ts';

const place = readFileSync('out/levels/place.bin');
const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array };
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; palette: Uint8Array; ctrl: number; mask: number; pattern(a: number): number };

const state = new Uint8Array(SIZE);
const writes: number[] = [];
// The sound's owners (STATUS §7): the driver's music writes the chip from `$8ECF-$8EEA` and `$8F87`
// (bank 3, the voices' music registers `$0321+X`, skipped while `$0311+X` holds an effect), its
// effects from `$8FA2-$8FCD` (`$0331+X`); the sample player (`$89AC`, `$4011`) is the music's drums.
let pc = 0;
const ownerCount = new Map<number, number>();
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const owner = () => {
  const o = m.prgOffset(pc);
  if (o >= 0x18fa2 && o <= 0x18fcd) return 0x80;
  if ((o >= 0x18ecf && o <= 0x18eea) || o === 0x18f87 || o === 0x189ac) return 0x40;
  return 0;
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
  const o = owner();
  writes.push((a - 0x4000) | o, v);
  ownerCount.set(o, (ownerCount.get(o) ?? 0) + 1);
};
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 140) {
    state[6] = ppu.ctrl;
    state[7] = ppu.mask;
    state.set(nes.oam, OAM);
    state.set(ppu.palette, PAL);
    state.set(ppu.vram.subarray(0, 0x800), NT);
    for (let i = 0; i < 0x2000; i++) state[CHR + i] = ppu.pattern(i);
  }
};

/** The field's scroll runs from its first line: where a line's nametable x or (y − line) changes. */
function bands(top: number) {
  const fy = (y: number, l: number) => (((y - l) % 240) + 240) % 240;
  let n = 0;
  for (let l = top; l <= LAST; l++) {
    const x = m.lineX[l] & 255;
    const y = fy(m.lineY[l] % 240, l);
    const b = SCROLL + 1 + 5 * (n - 1);
    if (n === 0 || state[b + 1] !== x || state[b + 3] !== (y & 255) || state[b + 4] !== y >> 8) {
      if (n === RUNS) break;
      state.set([l, x, 0, y & 255, y >> 8], SCROLL + 1 + 5 * n++);
    }
  }
  state[SCROLL] = n;
}

const total = run.pads.length;
const chunks: Buffer[] = [];
let chunk = Buffer.alloc(1 << 20);
let used = 0;
const push = (...bytes: number[]) => {
  if (used + bytes.length > chunk.length) {
    chunks.push(chunk.subarray(0, used));
    chunk = Buffer.alloc(1 << 20);
    used = 0;
  }
  for (const v of bytes) chunk[used++] = v;
};
const u16 = (v: number) => push(v & 255, (v >> 8) & 255);
for (const ch of 'BDTK') push(ch.charCodeAt(0));
push(total & 255, (total >> 8) & 255, (total >> 16) & 255, 0);
u16(SIZE);
const prev = new Uint8Array(SIZE);
const shownCount = new Map<number, number>();
const trails = new Map<number, [number, number, number][][]>();
const lastPt: ([number, number, number] | null)[] = [null, null];
let shownFrames = 0;
for (let f = 0; f <= total; f++) {
  writes.length = 0;
  if (f > 0) run.to(f);
  const n = place[f * 7];
  const shown = place[f * 7 + 1];
  const x = place.readInt16LE(f * 7 + 2);
  const y = place.readInt16LE(f * 7 + 4);
  const top = place[f * 7 + 6] || 36;
  state[0] = n;
  state[1] = shown;
  state[MAP] = x & 255;
  state[MAP + 1] = (x >> 8) & 255;
  state[MAP + 2] = y & 255;
  state[MAP + 3] = (y >> 8) & 255;
  state[8] = top;
  state[9] = m.lineNt[140] >> 10;
  bands(top);
  const diff: number[] = [];
  for (let i = 0; i < SIZE; i++) if (state[i] !== prev[i]) diff.push(i);
  prev.set(state);
  u16(diff.length);
  for (const i of diff) u16(i), push(state[i]);
  u16(writes.length / 2);
  for (const v of writes) push(v);
  if (!shown) {
    lastPt[0] = lastPt[1] = null;
    continue;
  }
  shownFrames++;
  shownCount.set(n, (shownCount.get(n) ?? 0) + 1);
  // Each toad (slots 0 and 1) where its feet fall on the field, if they do.
  const cam = camera(run);
  const r = m.ram;
  for (const s of [0, 1]) {
    const ox = (r[0x3ef + s] << 8) | r[0x3fe + s];
    const feet = ((r[0x40d + s] << 8) | r[0x41c + s]) - ((r[0x42b + s] << 8) | r[0x43a + s]);
    const sx = ox - cam.x;
    const sy = feet - cam.y;
    if (sx < 0 || sx > 255 || sy < top || sy > LAST) {
      lastPt[s] = null;
      continue;
    }
    const pt: [number, number, number] = [x + sx, y + sy - top, f];
    const key = n * 2 + s;
    if (!trails.has(key)) trails.set(key, []);
    const segs = trails.get(key)!;
    const lp = lastPt[s];
    if (!lp || f - lp[2] > 2 || Math.abs(pt[0] - lp[0]) > 24 || Math.abs(pt[1] - lp[1]) > 24) segs.push([]);
    segs[segs.length - 1].push(pt);
    lastPt[s] = pt;
  }
  if (f % 5000 === 0) console.log(`frame ${f}`);
}
chunks.push(chunk.subarray(0, used));
const raw = Buffer.concat(chunks);
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/take.bin.gz', gzipSync(raw, { level: 9 }));
const paths: Record<number, { segments: [number, number, number][][]; frames: number }> = {};
// The page draws one way a level: player 1's (slot 0), player 2's alongside as more segments.
for (const [key, segs] of trails) {
  const n = key >> 1;
  paths[n] ??= { segments: [], frames: shownCount.get(n) ?? 0 };
  paths[n].segments.push(...segs.filter((g) => g.length > 1));
}
writeFileSync(
  'out/levels/tas.json',
  JSON.stringify({ source: "Lobsterzelda and feos's TAS (TASVideos 4323M), replayed on the headless NES in step with FCEUX", levels: paths }) + '\n',
);
console.log(`sound writes: ${[...ownerCount].map(([o, k]) => `${o === 0x40 ? 'music' : o === 0x80 ? 'effects' : 'other'} ${k}`).join(', ')}`);
console.log(`${total} frames, ${shownFrames} with the field shown; ${(raw.length / 1e6).toFixed(1)} MB raw -> out/levels/take.bin.gz`);
for (const [k, c] of [...shownCount].sort((p, q) => p[0] - q[0])) console.log(`   level ${k}: ${c} frames shown, ${paths[k]?.segments.length ?? 0} path segments`);
