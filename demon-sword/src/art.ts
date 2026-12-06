/**
 * xrom's card art for Demon Sword, cut from the game's own frames on this NES:
 * - the logo: the title screen's red DEMON (top left) and SWORD (bottom right), on one line — power
 *   on, no pad, frame 900 (`runs/shots`: the title is whole from ~780);
 * - the hero: the sprites around him on frame 400 of the TAS (stage 1-1, where the run is still the
 *   TAS's: STATUS §3), found from his cells `$83:$82`, `$85:$84` and the camera (src/camera.ts);
 * - the cover: that frame whole; the share picture og.png.
 *   node --experimental-strip-types --no-warnings src/art.ts <out dir> [--title 900] [--play 400]
 * → logo.png, hero.png, cover.png, og.png, art.json; prints the logo's main colours for games.ts.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Machine } from '../libs/kit/src/machine.ts';
import { Run } from '../libs/kit/src/run.ts';
import { game } from '../libs/kit/src/game.ts';
import { encodePng } from '../libs/nes/src/png.ts';
import { TRANSPARENT, WIDTH, HEIGHT } from '../libs/nes/src/ppu.ts';
import { romFile } from './rom.ts';
import { camera } from './camera.ts';
import { drawMap } from './render.ts';

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith('--')) ?? 'runs/art';
const opt = (k: string, d: number) => (args.includes(k) ? Number(args[args.indexOf(k) + 1]) : d);
const TITLE = opt('--title', 900);
const PLAY = opt('--play', 400);
mkdirSync(out, { recursive: true });

interface Img {
  w: number;
  h: number;
  px: ArrayLike<number> & { [i: number]: number };
  alpha?: Uint8Array;
}
const crop = (src: Img, x0: number, y0: number, w: number, h: number): Img => {
  const px = new Uint32Array(w * h);
  const alpha = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      px[y * w + x] = src.px[(y0 + y) * src.w + x0 + x];
      alpha[y * w + x] = src.alpha ? src.alpha[(y0 + y) * src.w + x0 + x] : 255;
    }
  return { w, h, px, alpha };
};
const bbox = (img: Img, keep: (i: number) => boolean, x0 = 0, y0 = 0, x1 = img.w, y1 = img.h) => {
  let l = x1, t = y1, r = -1, b = -1;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++)
      if (keep(y * img.w + x)) {
        l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y);
      }
  return { x: l, y: t, w: r - l + 1, h: b - t + 1 };
};
const png = (img: Img, scale = 1) =>
  encodePng(img.alpha ? Array.from(img.px as ArrayLike<number>, (c, i) => (img.alpha![i] ? c & 0xffffff : TRANSPARENT)) : (img.px as ArrayLike<number>), img.w, img.h, scale);
const hex = (c: number) => '#' + (c & 0xffffff).toString(16).padStart(6, '0');

// The title screen, power on without a pad.
const m = new Machine(romFile(), game().machine);
for (let f = 0; f < TITLE; f++) m.frame(0);
const title: Img = { w: WIDTH, h: HEIGHT, px: m.ppu.pixels.slice() };
const red = (i: number) => {
  const c = title.px[i] & 0xffffff;
  return (c >> 16) > 0x90 && ((c >> 8) & 255) < 0x70 && (c & 255) < 0x70;
};
// DEMON in the top left (above the sword's hilt), SWORD in the bottom right (right of the hand).
const db = bbox(title, red, 0, 0, 160, 80);
const sb = bbox(title, red, 128, 140, WIDTH, 216);
const word = (b: { x: number; y: number; w: number; h: number }) => {
  const c = crop(title, b.x, b.y, b.w, b.h);
  // The letters whole, their dark outline too: clear only the black ground and the sword's greys.
  for (let i = 0; i < c.w * c.h; i++) {
    const v = c.px[i] & 0xffffff;
    const [rr, gg, bb] = [v >> 16, (v >> 8) & 255, v & 255];
    if (v === (title.px[0] & 0xffffff) || (Math.abs(rr - gg) < 24 && Math.abs(gg - bb) < 24)) c.alpha![i] = 0;
  }
  return c;
};
const demon = word(db);
const sword = word(sb);
const gap = 8;
const logo: Img = { w: demon.w + gap + sword.w, h: Math.max(demon.h, sword.h), px: new Uint32Array(0), alpha: undefined };
logo.px = new Uint32Array(logo.w * logo.h);
logo.alpha = new Uint8Array(logo.w * logo.h);
const put = (dst: Img, src: Img, x0: number, y0: number) => {
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      if (src.alpha && !src.alpha[y * src.w + x]) continue;
      dst.px[(y0 + y) * dst.w + x0 + x] = src.px[y * src.w + x];
      if (dst.alpha) dst.alpha[(y0 + y) * dst.w + x0 + x] = 255;
    }
};
put(logo, demon, 0, logo.h - demon.h);
put(logo, sword, demon.w + gap, logo.h - sword.h);
writeFileSync(`${out}/logo.png`, png(logo));
const counts = new Map<number, number>();
for (let i = 0; i < logo.w * logo.h; i++) if (logo.alpha![i]) counts.set(logo.px[i] & 0xffffff, (counts.get(logo.px[i] & 0xffffff) ?? 0) + 1);
console.log('logo', { demon: db, sword: sb }, 'colours', [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c, n]) => `${hex(c)}:${n}`).join(' '));

// The hero on a frame of the run.
const run = new Run();
run.to(PLAY);
const snap = run.m.ppu.snapshot();
const r = run.m.ram;
const c = camera(run.m);
const hx = r[0x83] * 256 + r[0x82] - c.x;
const hy = r[0x85] * 240 + r[0x84] - c.y;
const sprites: Img = { w: WIDTH, h: HEIGHT, px: snap.sprites, alpha: Uint8Array.from(snap.sprites, (v) => (v > 0xffffff ? 0 : 255)) };
const hb = bbox(sprites, (i) => sprites.alpha![i] > 0, Math.max(0, hx - 24), Math.max(0, hy - 48), Math.min(WIDTH, hx + 24), Math.min(184, hy + 8));
const hero = crop(sprites, hb.x, hb.y, hb.w, hb.h);
writeFileSync(`${out}/hero.png`, png(hero));
console.log('hero at', hx, hy, 'box', hb);
const cover: Img = { w: WIDTH, h: HEIGHT, px: snap.pixels.slice() };
writeFileSync(`${out}/cover.png`, png(cover));

// The share picture, 1200 × 630: the logo ×2 and the hero ×6 on the site's dark at the left, a
// strip of stage 1-1 and one of stage 3-1's waterfall at the right.
const og: Img = { w: 1200, h: 630, px: new Uint32Array(1200 * 630).fill(0x111111) };
const paste = (img: Img, x0: number, y0: number, s: number) => {
  for (let y = 0; y < img.h * s; y++)
    for (let x = 0; x < img.w * s; x++) {
      const i = Math.floor(y / s) * img.w + Math.floor(x / s);
      if (img.alpha && !img.alpha[i]) continue;
      if (x0 + x < og.w && y0 + y < og.h) og.px[(y0 + y) * og.w + x0 + x] = img.px[i];
    }
};
paste(logo, 40, 170, 2);
paste(hero, 40 + (logo.w * 2 - hero.w * 6) / 2, 170 + logo.h * 2 + 40, 6);
const strip = (n: number, x0: number, y0: number): Img => {
  const p = drawMap(n);
  const px = new Uint32Array(p.w * p.h);
  for (let i = 0; i < px.length; i++) px[i] = (p.rgb[i * 3] << 16) | (p.rgb[i * 3 + 1] << 8) | p.rgb[i * 3 + 2];
  return crop({ w: p.w, h: p.h, px }, x0, y0, 256, 630);
};
paste(strip(0, 1500, 700), 640, 0, 1);
paste(strip(4, 384, 0), 920, 0, 1);
writeFileSync(`${out}/og.png`, png(og));
writeFileSync(`${out}/art.json`, JSON.stringify({ logo: { width: logo.w, height: logo.h }, hero: { width: hero.w, height: hero.h }, cover: { width: 256, height: 240 } }, null, 1));
console.log('cover, og.png, art.json in', out);
