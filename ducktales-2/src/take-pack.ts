/**
 * McBobX's best-ending TAS packed for the maps' page, from this NES's replay of it (in step with
 * FCEUX, STATUS §3):
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 *
 * Per movie frame, the state the page draws the game's frame from (layout: take-pack-layout.ts): the
 * page level, shown, the field's place on the map, PPUCTRL and PPUMASK (line 140), the field's first
 * line, the field's scroll by lines, the sprite memory, the palette, the two nametables and the 8 KB
 * of CHR-RAM (the game unpacks its tiles there, STATUS §4); and the frame's sound-chip writes
 * (owner $40 the music's, $80 an effect's, STATUS §6).
 *
 * The place: the camera (src/camera.ts) at the field's first line (line 51: the status bar, then
 * the split's three blank lines). Shown: the level is in play (level.ts inPlay), the background is
 * on and the frame's tiles agree with the map there on more than half of the field.
 *
 * Out: out/levels/take.bin.gz — "DTTK", u32 frames, u16 state size, then per frame: u16 count,
 * count × (u16 index, u8 value) changed since the frame before; u16 writes, writes × (u8 register −
 * $4000 | owner, u8 value). And out/levels/tas.json: Scrooge's way per page level (`$97:$96` his
 * x across the grid, `$9A:$99` 2 px above his feet in the cartridge's 256-high rooms, less 16 px per
 * room row of the camera on the map: STATUS §6).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { inPlay, level, mapTile, LEVELS } from './level.ts';
import { cameraOf, FIELD_TOP } from './camera.ts';
import { CHR, LAST, MAP, NT, OAM, PAL, RUNS, SCROLL, SIZE } from './take-pack-layout.ts';

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array };
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; palette: Uint8Array; ctrl: number; mask: number; pattern(a: number): number; bank(n: number): number };

const state = new Uint8Array(SIZE);
const writes: number[] = [];
// The sound's owners (STATUS §6): the driver (PRG bank 0) writes the chip from `$8159`, `$8168`,
// `$818F`, `$8198` for the stream in X — 0-3 the music's (pulse 1, pulse 2, triangle, noise), 4-5 the
// effects' (on pulse 2 and the noise); `$834D` silences the noise as an effect starts (`$832B-$834D`);
// `$8233-$8252` silences the chip as a song starts. src/experiments/sound-writers.ts.
let pc = 0;
const cpu = m.nes.cpu as unknown as { x: number };
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const ownerCount = new Map<number, number>();
const owner = () => {
  const o = m.prgOffset(pc);
  if (o === 0x159 || o === 0x168 || o === 0x18f || o === 0x198) return cpu.x < 4 ? 0x40 : 0x80;
  if (o === 0x34d) return 0x80;
  if (o >= 0x233 && o <= 0x252) return 0x40;
  return 0;
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
  const o = owner();
  ownerCount.set(o, (ownerCount.get(o) ?? 0) + 1);
  writes.push((a - 0x4000) | o, v);
};
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 140) {
    state[6] = ppu.ctrl;
    state[7] = ppu.mask;
    state.set(nes.oam, OAM);
    state.set(ppu.palette, PAL);
    state.set(ppu.vram.subarray(ppu.bank(0), ppu.bank(0) + 0x400), NT);
    state.set(ppu.vram.subarray(ppu.bank(1), ppu.bank(1) + 0x400), NT + 0x400);
    for (let i = 0; i < 0x2000; i++) state[CHR + i] = ppu.pattern(i);
  }
};

/** The field's first line: the split blanks lines 48-50 (camera.ts), the field starts at 51. */
let topOff = 0;
function fieldTop(): number {
  if (!(m.lineMask[FIELD_TOP] & 0x08) && m.lineMask[140] & 0x08) topOff++;
  return FIELD_TOP;
}


/** The field's scroll runs from its first line: where a line's nametable x or (y − line) changes. */
function bands(top: number) {
  const fy = (y: number, l: number) => (((y - l) % 240) + 240) % 240;
  let n = 0;
  for (let l = top; l <= LAST; l++) {
    const x = m.lineX[l] & 511;
    const y = fy(m.lineY[l] % 240, l);
    const b = SCROLL + 1 + 5 * (n - 1);
    if (n === 0 || state[b + 1] !== (x & 255) || state[b + 2] !== x >> 8 || state[b + 3] !== (y & 255) || state[b + 4] !== y >> 8) {
      if (n === RUNS) break;
      state.set([l, x & 255, x >> 8, y & 255, y >> 8], SCROLL + 1 + 5 * n++);
    }
  }
  state[SCROLL] = n;
}

const lvs = Array.from({ length: LEVELS }, (_, l) => level(l));
/** How many of the field's tiles (every other one) are the map's with screen line 0 at map (x, y). */
function matching(l: number, x: number, y: number, top: number): number {
  let ok = 0;
  let all = 0;
  for (let sy = top + 4; sy < 236; sy += 16) {
    for (let sx = 4; sx < 256; sx += 16) {
      const t = mapTile(lvs[l], (x + sx) >> 3, (y + sy) >> 3);
      if (!t) continue;
      const px = (m.lineX[sy] + sx) & 511;
      const py = m.lineY[sy] % 240;
      all++;
      if (ppu.vram[ppu.bank(px >> 8) + (py >> 3) * 32 + ((px & 255) >> 3)] === t.tile) ok++;
    }
  }
  return all ? ok / all : 0;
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
for (const ch of 'DTTK') push(ch.charCodeAt(0));
push(total & 255, (total >> 8) & 255, (total >> 16) & 255, 0);
u16(SIZE);
const prev = new Uint8Array(SIZE);
const shownCount = new Map<number, number>();
const trails = new Map<number, [number, number, number][][]>();
let lastPt: [number, number, number] | null = null;
let shownFrames = 0;
for (let f = 0; f <= total; f++) {
  writes.length = 0;
  if (f > 0) run.to(f);
  const r = m.ram;
  const l = inPlay(r) ? r[0xc8] : -1;
  const top = fieldTop();
  let shown = 0;
  let at = { x: 0, y: 0 };
  if (l >= 0 && state[7] & 0x08) {
    const cam = cameraOf(m, lvs[l]);
    if (matching(l, cam.x, cam.y, top) > 0.5) {
      shown = 1;
      at = { x: cam.x, y: cam.y + top };
    }
  }
  state[0] = l >= 0 ? l + 1 : 0;
  state[1] = shown;
  state[MAP] = at.x & 255;
  state[MAP + 1] = (at.x >> 8) & 255;
  state[MAP + 2] = at.y & 255;
  state[MAP + 3] = (at.y >> 8) & 255;
  state[8] = top;
  bands(top);
  const diff: number[] = [];
  for (let i = 0; i < SIZE; i++) if (state[i] !== prev[i]) diff.push(i);
  prev.set(state);
  u16(diff.length);
  for (const i of diff) u16(i), push(state[i]);
  u16(writes.length / 2);
  for (const v of writes) push(v);
  if (f % 5000 === 0) console.log(`frame ${f}`);
  if (!shown) {
    lastPt = null;
    continue;
  }
  shownFrames++;
  const n = l + 1;
  shownCount.set(n, (shownCount.get(n) ?? 0) + 1);
  // Scrooge: x `$97:$96` across the grid, `$9A:$99` 2 px above his feet in the cartridge's world of
  // 256-high rooms, drawn 16 px higher per room row of the camera (`$1B`) on the map (STATUS §6).
  const pt: [number, number, number] = [r[0x97] * 256 + r[0x96], r[0x9a] * 256 + r[0x99] + 2 - 16 * r[0x1b], f];
  if (!trails.has(n)) trails.set(n, []);
  const segs = trails.get(n)!;
  if (!lastPt || f - lastPt[2] > 2 || Math.abs(pt[0] - lastPt[0]) > 24 || Math.abs(pt[1] - lastPt[1]) > 24) segs.push([]);
  segs[segs.length - 1].push(pt);
  lastPt = pt;
}
chunks.push(chunk.subarray(0, used));
const raw = Buffer.concat(chunks);
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/take.bin.gz', gzipSync(raw, { level: 9 }));
const paths: Record<number, { segments: [number, number, number][][]; frames: number }> = {};
for (const [n, segs] of trails) paths[n] = { segments: segs.filter((g) => g.length > 1), frames: shownCount.get(n) ?? 0 };
writeFileSync(
  'out/levels/tas.json',
  JSON.stringify({ source: "McBobX's best-ending TAS (TASVideos 7098M), replayed on the headless NES in step with FCEUX", levels: paths }) + '\n',
);
console.log(`sound writes: ${[...ownerCount].map(([o, k]) => `${o === 0x40 ? 'music' : o === 0x80 ? 'effects' : 'other'} ${k}`).join(', ')}`);
console.log(`field top: ${topOff} frames in play with line ${FIELD_TOP} blank`);
console.log(`${total} frames, ${shownFrames} with the field shown; ${(raw.length / 1e6).toFixed(1)} MB raw -> out/levels/take.bin.gz`);
for (const [k, c] of [...shownCount].sort((p, q) => p[0] - q[0])) console.log(`   level ${k}: ${c} frames shown, ${paths[k]?.segments.length ?? 0} path segments`);
