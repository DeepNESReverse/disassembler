/**
 * The run's frames against the maps they are laid on (the page, src/play/player.js): every `STEP`-th
 * frame of out/levels/take.bin.gz with the field on a map, its background drawn as the player draws
 * it (the per-line scroll and CHR banks of the take), compared pixel by pixel with the mission's map
 * (out/levels/<n>.png) at the place the take gives (`MAP`). A frame matching under 90 % there is
 * searched ±`R` px around it; the frames with a better place elsewhere are listed by mission.
 *   node --experimental-strip-types --no-warnings src/experiments/take-on-map.ts [STEP] [R]
 * `PNG=f,f…` also writes those frames' backgrounds as drawn to runs/take-<f>.png.
 */
import { readFileSync } from 'node:fs';
import { gunzipSync, inflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { NES_RGB } from '../../libs/nes/src/palette.ts';
import { romFile } from '../rom.ts';
import { BANKS, MAP, NT, PAL, SCROLL } from '../take-pack-layout.ts';

const STEP = Number(process.argv[2] ?? 10);
const R = Number(process.argv[3] ?? 8);
const W = 256, H = 186;
const PNG = new Set((process.env.PNG ?? '').split(',').filter(Boolean).map(Number));

const rom = romFile();
const prg = rom[4] * 0x4000;
const chr = rom.subarray(16 + prg, 16 + prg + rom[5] * 0x2000);

function readPng(file: string) {
  const b = readFileSync(file);
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20), type = b[25];
  const ch = type === 6 ? 4 : 3;
  const idat: Buffer[] = [];
  for (let o = 8; o < b.length; ) {
    const n = b.readUInt32BE(o), t = b.toString('ascii', o + 4, o + 8);
    if (t === 'IDAT') idat.push(b.subarray(o + 8, o + 8 + n));
    o += 12 + n;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const px = new Int32Array(w * h);
  const stride = 1 + w * ch;
  if (raw.some((_, i) => i % stride === 0 && raw[i] !== 0)) throw new Error(`${file}: filtered rows`);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = y * stride + 1 + x * ch;
      px[y * w + x] = ch === 4 && raw[o + 3] === 0 ? -1 : (raw[o] << 16) | (raw[o + 1] << 8) | raw[o + 2];
    }
  return { w, h, px };
}

const maps = new Map<string, ReturnType<typeof readPng>>();
const pic = (src: string) => {
  if (!maps.has(src)) maps.set(src, readPng(`out/levels/${src}`));
  return maps.get(src)!;
};
/** A room behind a door (maps.ts DOORS) has its own picture at x, y of the mission's map. */
const levels = JSON.parse(readFileSync('out/levels/maps.json', 'utf8')).levels as { n: number; pieces: { area: number; x: number; y: number; overlay?: boolean; src?: string }[] }[];
const mapOf = (n: number, area: number) => {
  const room = levels[n - 1].pieces.find((p) => p.overlay && p.area === area);
  return room ? { m: pic(room.src!), dx: room.x, dy: room.y } : { m: pic(`${n}.png`), dx: 0, dy: 0 };
};

const data = gunzipSync(readFileSync('out/levels/take.bin.gz'));
const frames = (data[4] | (data[5] << 8) | (data[6] << 16) | (data[7] * 0x1000000)) + 1;
const size = data[8] | (data[9] << 8);
const s = new Uint8Array(size);
const i16 = (lo: number, hi: number) => (((hi << 8) | lo) << 16) >> 16;

const pal = (i: number) => s[PAL + ((i & 0x13) === 0x10 ? i & 0x0f : i)];
const runOf = (line: number) => {
  let r = 0;
  for (let k = 1; k < s[12]; k++) if (s[BANKS + 9 * k] <= line) r = k;
  return BANKS + 9 * r + 1;
};
const scrollOf = (line: number) => {
  let b = SCROLL + 1;
  for (let k = 1; k < s[SCROLL]; k++) if (s[SCROLL + 1 + 5 * k] <= line) b = SCROLL + 1 + 5 * k;
  return [s[b + 1] | (s[b + 2] << 8), s[b + 3] | (s[b + 4] << 8)];
};
const chrAt = (bank: number, a: number) => chr[s[bank + (a >> 10)] * 0x400 + (a & 0x3ff)];

/** The frame's background, opaque pixels only (-1 elsewhere), as the player draws it. */
const field = new Int32Array(W * H);
function draw() {
  field.fill(-1);
  const ctrl = s[6], mask = s[7];
  if (!(mask & 0x08)) return;
  const bgTable = (ctrl & 0x10) << 8;
  const first = s[13];
  for (let line = first; line < H; line++) {
    const bank = runOf(line);
    const [planeX, planeY] = scrollOf(line);
    const py = (planeY + line) % 480, row = (py % 240) >> 3, fy = py & 7, top = py >= 240 ? 2 : 0;
    for (let x = mask & 0x02 ? 0 : 8; x < W; x++) {
      const pxl = (planeX + x) & 511, cx = (pxl & 255) >> 3, base = NT + (top | (pxl >> 8)) * 0x400;
      const tile = s[base + row * 32 + cx];
      const attr = s[base + 0x3c0 + (row >> 2) * 8 + (cx >> 2)];
      const p = (attr >> (((row & 2) << 1) | (cx & 2))) & 3;
      const a = bgTable + tile * 16 + fy, b = 7 - (pxl & 7);
      const c = ((chrAt(bank, a) >> b) & 1) | (((chrAt(bank, a + 8) >> b) & 1) << 1);
      if (c) field[line * W + x] = NES_RGB[pal(p * 4 + c) & 0x3f];
    }
  }
}

function match(m: ReturnType<typeof readPng>, X: number, Y: number) {
  let ok = 0, n = 0;
  for (let y = 0; y < H; y += 2)
    for (let x = 0; x < W; x += 2) {
      const v = field[y * W + x];
      if (v < 0) continue;
      const mx = X + x, my = Y + y;
      if (mx < 0 || my < 0 || mx >= m.w || my >= m.h) continue;
      const u = m.px[my * m.w + mx];
      if (u < 0) continue;
      n++;
      if (u === v) ok++;
    }
  return n > 200 ? ok / n : -1;
}

const off = new Map<number, { f: number; x: number; y: number; dx: number; dy: number; at: number; best: number }[]>();
const checked = new Map<number, number>();
let o = 10;
for (let f = 0; f < frames; f++) {
  const count = data[o] | (data[o + 1] << 8);
  o += 2;
  for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
  o += 2 + 2 * (data[o] | (data[o + 1] << 8));
  const n = s[0];
  if (PNG.has(f)) {
    draw();
    writeFileSync(`runs/take-${f}.png`, encodePng(Array.from(field), W, H, 2));
  }
  if (f % STEP || !n || !s[1]) continue;
  draw();
  const { m, dx: ox, dy: oy } = mapOf(n, s[14]);
  const X = i16(s[MAP], s[MAP + 1]) - ox, Y = i16(s[MAP + 2], s[MAP + 3]) - oy;
  const at = match(m, X, Y);
  if (at < 0) continue;
  checked.set(n, (checked.get(n) ?? 0) + 1);
  if (at >= 0.9) continue;
  let best = at, bx = 0, by = 0;
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++) {
      const r = match(m, X + dx, Y + dy);
      if (r > best + 0.02) (best = r), (bx = dx), (by = dy);
    }
  if (!off.has(n)) off.set(n, []);
  off.get(n)!.push({ f, x: X, y: Y, dx: bx, dy: by, at, best });
}

for (const [n, c] of [...checked].sort((a, b) => a[0] - b[0])) {
  const list = off.get(n) ?? [];
  const moved = list.filter((e) => e.dx || e.dy);
  console.log(`mission ${n}: ${c} frames, ${list.length} under 90 %, ${moved.length} better elsewhere`);
  for (const e of moved.slice(0, Number(process.env.SHOW ?? 12))) console.log(`  frame ${e.f}: at ${e.x},${e.y} ${(e.at * 100).toFixed(0)} %, at ${e.dx > 0 ? '+' : ''}${e.dx},${e.dy > 0 ? '+' : ''}${e.dy} ${(e.best * 100).toFixed(0)} %`);
  const low = list.filter((e) => !e.dx && !e.dy);
  for (const e of low.slice(0, Number(process.env.SHOW ?? 4))) console.log(`  frame ${e.f}: at ${e.x},${e.y} ${(e.at * 100).toFixed(0)} %, no better place`);
}
