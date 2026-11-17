/**
 * A short clip for a Reddit post (after Cliffhanger's src/reddit-clip.ts): ktwo's run over the maps,
 * one level of each world, so that it is plain the maps are the game's own places and the run goes
 * over them → <out>.mp4 (1280×720, 30 fps) and a GIF beside it, made by ffmpeg.
 *   node --experimental-strip-types --no-warnings src/reddit-clip.ts <out without extension>
 *
 * Per level: close first — the game's own frame where the camera is, laid on the map (as the maps
 * page has it) — then the view draws back while the run speeds up over the rest of the level, the
 * route drawn behind and the items Bart has not yet taken lying on the map; at the end the view draws
 * back to the whole level. The world's name in the game's own font (the xrom art's font.png) in the
 * corner. The game's frames are this NES's replay of the movie (run.ts, in step with FCEUX), placed
 * by the packed run's field place on the page's level (take.bin.gz, MAP); only frames where the
 * field is the map (shown) are used, so the fades and the level cards are left out.
 */
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { spawn, execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { Run } from './run.ts';
import { placeOf } from './maps.ts';
import { MAP } from './take-pack-layout.ts';

const out = process.argv[2] ?? 'out/art/reddit-clip';
const OW = 1280, OH = 720, FPS = 30;
// Lines 8-215: below 216 the game's field is black.
const TOP = 8, FH = 208, FW = 256;
const BACK = 0x101018;

type Img = { w: number; h: number; px: Uint32Array; a?: Uint8Array };
function readPng(path: string): Img {
  const b = readFileSync(path);
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
  const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', path, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 30 });
  const px = new Uint32Array(w * h), a = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    px[i] = (raw[4 * i] << 16) | (raw[4 * i + 1] << 8) | raw[4 * i + 2];
    a[i] = raw[4 * i + 3];
  }
  return { w, h, px, a };
}
/** Halved again and again (each pixel the average of four), for the view drawn back. */
function pyramid(img: Img): Img[] {
  const lv: Img[] = [img];
  while (lv[lv.length - 1].w > 400) {
    const a = lv[lv.length - 1];
    const w = a.w >> 1, h = a.h >> 1, px = new Uint32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const c = a.px[(2 * y + dy) * a.w + 2 * x + dx];
        (r += (c >> 16) & 255), (g += (c >> 8) & 255), (b += c & 255);
      }
      px[y * w + x] = ((r >> 2) << 16) | ((g >> 2) << 8) | (b >> 2);
    }
    lv.push({ w, h, px });
  }
  return lv;
}

// ---------------------------------------------------------------- the levels shown
const MAPS = JSON.parse(readFileSync('out/levels/maps.json', 'utf8')).levels as { n: number; src: string; w: number; h: number }[];
const PATH = JSON.parse(readFileSync('out/levels/tas.json', 'utf8')).levels as Record<string, { segments: number[][][] }>;
const ITEMS = JSON.parse(readFileSync('out/levels/items.json', 'utf8')) as {
  items: { map: number; wx: number; wy: number; pic: string | null; taken: number | null }[];
  looks: Record<string, { dx: number; dy: number }>;
};
const SHOW = [
  { n: 2, label: 'CHINA' },
  { n: 4, label: 'NORTH POLE' },
  { n: 7, label: 'EGYPT' },
  { n: 10, label: 'HOLLYWOOD' },
];

// ---------------------------------------------------------------- the run's frames kept, and their place
const take = gunzipSync(readFileSync('out/levels/take.bin.gz'));
const total = take.readUInt32LE(4);
const st = new Uint8Array(take.readUInt16LE(8));
const i16 = (lo: number, hi: number) => (((hi << 8) | lo) << 16) >> 16;
const kept = new Map<number, { f: number; x: number; y: number }[]>();
for (let f = 0, o = 10; f <= total; f++) {
  const n = take.readUInt16LE(o);
  o += 2;
  for (let k = 0; k < n; k++, o += 3) st[take.readUInt16LE(o)] = take[o + 2];
  o += 2 + 2 * take.readUInt16LE(o);
  if (!st[1]) continue;
  const lvl = placeOf(st[0])?.n;
  if (lvl === undefined) continue;
  if (!kept.has(lvl)) kept.set(lvl, []);
  kept.get(lvl)!.push({ f, x: i16(st[MAP], st[MAP + 1]), y: i16(st[MAP + 2], st[MAP + 3]) });
}

// ---------------------------------------------------------------- the font
const fontPath = `${homedir()}/xrom/public/art/simpsons-the-bart-vs-the-world/font.png`;
const font = existsSync(fontPath) ? readPng(fontPath) : null;
const GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.,';

// ---------------------------------------------------------------- per level: the time line
const CLOSE_T = 1.3 * FPS, BACK_T = 1 * FPS, FAST_T = 3 * FPS, WHOLE_T = 1.2 * FPS, HOLD_T = 0.6 * FPS;
const LEN = CLOSE_T + FAST_T + WHOLE_T + HOLD_T;
const CLOSE = 2.5, FAR = 0.6;
const ease = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
const lerpLog = (a: number, b: number, t: number) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * t);

const run = new Run();
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${OW}x${OH}`, '-r', String(FPS), '-i', '-',
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', `${out}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
const frame = new Uint32Array(OW * OH);
const rgb = Buffer.alloc(OW * OH * 3);
const put = (x: number, y: number, c: number) => {
  if (x >= 0 && y >= 0 && x < OW && y < OH) frame[y * OW + x] = c;
};
function line(x0: number, y0: number, x1: number, y1: number, c: number, wdt: number) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n);
    for (let dy = -wdt; dy <= wdt; dy++) for (let dx = -wdt; dx <= wdt; dx++) put(x + dx, y + dy, c);
  }
}
function text(s: string, x0: number, y0: number, k: number) {
  if (!font) return;
  for (const [pass, off, col] of [[0, k, 0x000000], [1, 0, -1]] as const) {
    void pass;
    let x = x0;
    for (const ch of s) {
      const g = GLYPHS.indexOf(ch);
      if (g >= 0) {
        for (let y = 0; y < 8; y++) for (let gx = 0; gx < 8; gx++) {
          const i = y * font.w + g * 8 + gx;
          if (!font.a![i]) continue;
          const c = col < 0 ? font.px[i] : col;
          for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) put(x + gx * k + dx + off, y0 + y * k + dy + off, c);
        }
      }
      x += 8 * k;
    }
  }
}
const pics = new Map<string, Img>();
const pic = (p: string) => pics.get(p) ?? (pics.set(p, readPng(`out/levels/items/${p}.png`)), pics.get(p)!);

for (const { n, label } of SHOW) {
  const lvl = MAPS.find((l) => l.n === n)!;
  const levels = pyramid(readPng(`out/levels/${lvl.src}`));
  const WW = lvl.w, WH = lvl.h;
  const frames = kept.get(n)!;
  const route = (PATH[String(n)]?.segments ?? []).filter((g) => g.length > 1);
  const items = ITEMS.items.filter((i) => placeOf(i.map)?.n === n && i.pic);
  const WHOLE = Math.min(OW / WW, OH / WH) * 0.96;
  const far = Math.max(FAR, WHOLE);
  const SLOW = 2 * CLOSE_T; // ×1: two of the game's frames a clip frame
  // The level's last second is its fade (dark, but the tiles still the map's): stop before it.
  const END = frames.length - 1 - 60;
  let vx = NaN, vy = NaN;
  for (let i = 0; i < LEN; i++) {
    let k: number, z: number, whole = 0;
    if (i < CLOSE_T) (k = 2 * i), (z = CLOSE);
    else if (i < CLOSE_T + FAST_T) {
      const t = (i - CLOSE_T) / FAST_T;
      // Speeding up: the run's place goes as t² past the close part's end.
      k = Math.round(SLOW + (END - SLOW) * t * t);
      z = lerpLog(CLOSE, far, ease((i - CLOSE_T) / BACK_T));
    } else {
      k = END;
      whole = ease((i - CLOSE_T - FAST_T) / WHOLE_T);
      z = lerpLog(far, WHOLE, whole);
    }
    k = Math.min(k, END);
    const cur = frames[k];
    run.to(cur.f);
    // The view: centred on the game's frame (eased), inside the level; at the end on the level's middle.
    const tx = cur.x + FW / 2, ty = cur.y + TOP + FH / 2;
    if (Number.isNaN(vx)) (vx = tx), (vy = ty);
    const follow = i < CLOSE_T ? 1 : 0.3;
    (vx += (tx - vx) * follow), (vy += (ty - vy) * follow);
    let cx = vx + (WW / 2 - vx) * whole, cy = vy + (WH / 2 - vy) * whole;
    const hw = OW / 2 / z, hh = OH / 2 / z;
    cx = hw * 2 >= WW ? WW / 2 : Math.max(Math.min(cx, WW - hw), hw);
    cy = hh * 2 >= WH ? WH / 2 : Math.max(Math.min(cy, WH - hh), hh);
    const left = cx - hw, top = cy - hh;
    // The map, from the copy as fine as the view needs.
    let L = 0;
    while (L + 1 < levels.length && 1 / 2 ** (L + 1) >= z) L++;
    const lv = levels[L], ls = 1 / 2 ** L;
    for (let y = 0; y < OH; y++) {
      const ly = Math.floor((top + y / z) * ls);
      for (let x = 0; x < OW; x++) {
        const lx = Math.floor((left + x / z) * ls);
        frame[y * OW + x] = lx >= 0 && ly >= 0 && lx < lv.w && ly < lv.h ? lv.px[ly * lv.w + lx] : BACK;
      }
    }
    // The items not yet taken, as the game draws them.
    for (const it of items) {
      if (it.taken !== null && it.taken <= cur.f) continue;
      const p = pic(it.pic!), lk = ITEMS.looks[it.pic!] ?? { dx: 0, dy: 0 };
      const ox = (it.wx + lk.dx - left) * z, oy = (it.wy + lk.dy - top) * z;
      if (ox > OW || oy > OH || ox + p.w * z < 0 || oy + p.h * z < 0) continue;
      for (let y = Math.max(0, Math.floor(oy)); y < Math.min(OH, Math.ceil(oy + p.h * z)); y++) {
        const sy = Math.floor((y - oy) / z);
        if (sy < 0 || sy >= p.h) continue;
        for (let x = Math.max(0, Math.floor(ox)); x < Math.min(OW, Math.ceil(ox + p.w * z)); x++) {
          const sx = Math.floor((x - ox) / z);
          if (sx >= 0 && sx < p.w && p.a![sy * p.w + sx] > 127) frame[y * OW + x] = p.px[sy * p.w + sx];
        }
      }
    }
    // The route so far.
    for (const seg of route) {
      for (let p = 1; p < seg.length && seg[p][2] <= cur.f; p++) {
        if (Math.abs(seg[p][0] - seg[p - 1][0]) > 64 || Math.abs(seg[p][1] - seg[p - 1][1]) > 64) continue;
        line((seg[p - 1][0] - left) * z, (seg[p - 1][1] - top) * z, (seg[p][0] - left) * z, (seg[p][1] - top) * z, 0xb48cff, z > 0.3 ? 1 : 0);
      }
    }
    // The game's frame on the map, its hidden left columns clear; the map around it a little darker.
    const pix = run.m.ppu.pixels as unknown as ArrayLike<number>;
    const mask = (run.m.ppu as unknown as { mask: number }).mask;
    const fx = (cur.x - left) * z, fy = (cur.y + TOP - top) * z;
    const w = FW * z, h = FH * z;
    const dim = 1 - 0.35 * ease(Math.min(1, i / (0.8 * FPS))) * (1 - whole);
    if (dim < 1) {
      for (let p = 0; p < OW * OH; p++) {
        const x = p % OW, y = (p / OW) | 0;
        if (x >= fx && x < fx + w && y >= fy && y < fy + h) continue;
        const c = frame[p];
        frame[p] = (Math.round(((c >> 16) & 255) * dim) << 16) | (Math.round(((c >> 8) & 255) * dim) << 8) | Math.round((c & 255) * dim);
      }
    }
    for (let y = Math.max(0, Math.floor(fy)); y < Math.min(OH, Math.ceil(fy + h)); y++) {
      const sy = Math.floor((y - fy) / z);
      if (sy < 0 || sy >= FH) continue;
      for (let x = Math.max(0, Math.floor(fx)); x < Math.min(OW, Math.ceil(fx + w)); x++) {
        const sx = Math.floor((x - fx) / z);
        if (sx < 0 || sx >= FW || (sx < 8 && !(mask & 0x02))) continue;
        frame[y * OW + x] = pix[(TOP + sy) * FW + sx] & 0xffffff;
      }
    }
    const o = 0xe6e9ef;
    for (const d of [1, 2]) {
      line(fx - d, fy - d, fx + w + d - 1, fy - d, o, 0), line(fx - d, fy + h + d - 1, fx + w + d - 1, fy + h + d - 1, o, 0);
      line(fx - d, fy - d, fx - d, fy + h + d - 1, o, 0), line(fx + w + d - 1, fy - d, fx + w + d - 1, fy + h + d - 1, o, 0);
    }
    text(label, 28, 28, 4);
    for (let p = 0; p < OW * OH; p++) {
      const c = frame[p];
      (rgb[3 * p] = (c >> 16) & 255), (rgb[3 * p + 1] = (c >> 8) & 255), (rgb[3 * p + 2] = c & 255);
    }
    if (!ff.stdin.write(rgb)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 30 === 0) console.log(`level ${n} ${i}/${LEN} frame ${cur.f} zoom ${z.toFixed(3)}`);
  }
}
ff.stdin.end();
await new Promise((r) => ff.on('close', r));
// The GIF: 12 frames a second, 640 px wide (under Reddit's 20 MB), one palette for the clip.
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}.mp4`, '-vf', `fps=${process.env.GIF_FPS ?? 12},scale=${process.env.GIF_W ?? 640}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`, `${out}.gif`]);
console.log(`${out}.mp4, ${out}.gif: ${((SHOW.length * LEN) / FPS).toFixed(1)} s`);
