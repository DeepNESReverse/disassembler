/**
 * xrom's card art for The Blues Brothers, cut from the game's own frames on this NES: the title
 * screen's "THE BLUES BROTHERS" logo and Jake off its sprite layer (the TAS skips the title, so the
 * title comes from a power-on with Start pressed: shots.ts' "wait 200, start 3" then frame --title),
 * a frame of the TAS as the cover, and the share picture.
 *   node --experimental-strip-types --no-warnings src/art.ts <out dir> [--title F] [--play F]
 * → logo.png, hero.png, cover.png, og.png, art.json; prints the logo's main colours for games.ts.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, TRANSPARENT, WIDTH } from '../libs/nes/src/ppu.ts';
import { BUTTON, Machine } from '../libs/kit/src/machine.ts';
import { romFile } from '../libs/kit/src/rom.ts';
import { game } from '../libs/kit/src/game.ts';
import { Run } from '../libs/kit/src/run.ts';
import { CHAPTERS } from './level.ts';
import { renderChapter } from './render.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: number) => (args.includes(k) ? Number(args[args.indexOf(k) + 1]) : d);
const out = resolve(args.find((a) => !a.startsWith('--') && isNaN(Number(a))) ?? 'out/art');
mkdirSync(out, { recursive: true });
const TITLE = opt('--title', 320);
const PLAY = opt('--play', 4000);

type Img = { w: number; h: number; px: Uint32Array; alpha?: Uint8Array };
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
/** The box of the pixels `keep` says yes to, inside x0..x1, y0..y1. */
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
  encodePng(img.alpha ? Array.from(img.px, (c, i) => (img.alpha![i] ? c & 0xffffff : TRANSPARENT)) : img.px, img.w, img.h, scale);

// The title: power on, Start on frames 200-202 (the licence screen waits for it), frame TITLE.
const m = new Machine(romFile(), game().machine);
for (let f = 0; f < TITLE; f++) m.frame(f >= 200 && f < 203 ? BUTTON.start : 0);
const snapT = m.ppu.snapshot();
// The background layer only: Jake, Elwood and "JAKE" are sprites standing on the logo.
const title: Img = { w: WIDTH, h: HEIGHT, px: snapT.background.slice() };
const back = title.px[0];
// The logo: "THE BLUES BROTHERS" under the brothers' faces (lines 176-232).
// The wall's last bricks (its three blues) reach line 180 beside "THE": left out.
const WALL = new Set([0x3032ec, 0x787cec, 0x081090]);
const inLogo = (i: number) => title.px[i] !== back && !WALL.has(title.px[i] & 0xffffff);
const lb = bbox(title, inLogo, 0, 176, WIDTH, 232);
const logo = crop(title, lb.x, lb.y, lb.w, lb.h);
logo.px.forEach((_, i) => { if (!inLogo((lb.y + Math.floor(i / lb.w)) * WIDTH + lb.x + (i % lb.w))) logo.alpha![i] = 0; });
writeFileSync(`${out}/logo.png`, png(logo));
const counts = new Map<number, number>();
logo.px.forEach((c, i) => logo.alpha![i] && counts.set(c, (counts.get(c) ?? 0) + 1));
const hex = (c: number) => '#' + (c & 0xffffff).toString(16).padStart(6, '0');
console.log('logo', lb, 'colours', [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c, n]) => `${hex(c)}:${n}`).join(' '));

// Jake: the title's OAM 0-7 (x 33-49, y 159-191; experiments/title-layers.ts), under his name.
const sprites: Img = { w: WIDTH, h: HEIGHT, px: snapT.sprites, alpha: Uint8Array.from(snapT.sprites, (c) => (c > 0xffffff ? 0 : 255)) };
const hb = bbox(sprites, (i) => sprites.px[i] <= 0xffffff, 30, 161, 56, 200);
const hero = crop(sprites, hb.x, hb.y, hb.w, hb.h);
writeFileSync(`${out}/hero.png`, png(hero));
console.log('hero', hb);

const run = new Run();
run.to(PLAY);
const cover: Img = { w: WIDTH, h: HEIGHT, px: run.m.ppu.pixels.slice() };
writeFileSync(`${out}/cover.png`, png(cover));

// The share picture, 1200 × 630: the logo ×2 and Jake ×5 on the site's dark at the left, two
// 256-wide strips of the maps at the right (chapter 1's store and chapter 3's jail).
const og: Img = { w: 1200, h: 630, px: new Uint32Array(1200 * 630).fill(0x111111) };
const paste = (img: Img, x0: number, y0: number, s: number) => {
  for (let y = 0; y < img.h * s; y++)
    for (let x = 0; x < img.w * s; x++) {
      const i = Math.floor(y / s) * img.w + Math.floor(x / s);
      if (img.alpha && !img.alpha[i]) continue;
      if (x0 + x < og.w && y0 + y < og.h) og.px[(y0 + y) * og.w + x0 + x] = img.px[i];
    }
};
paste(logo, 320 - logo.w, 170, 2);
paste(hero, 320 - Math.round((hero.w * 5) / 2), 170 + logo.h * 2 + 40, 5);
paste(renderChapter(CHAPTERS[0], 700, 400, 256, 630), 640, 0, 1);
paste(renderChapter(CHAPTERS[2], 300, 300, 256, 630), 920, 0, 1);
writeFileSync(`${out}/og.png`, png(og));
writeFileSync(`${out}/art.json`, JSON.stringify({ logo: { width: logo.w, height: logo.h }, hero: { width: hero.w, height: hero.h }, cover: { width: 256, height: 240 } }, null, 1));
console.log('cover, og.png, art.json in', out);
