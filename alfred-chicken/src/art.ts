/**
 * xrom's card art for Alfred Chicken, cut from the game's own frames on this NES (the TAS's first
 * minutes, which play as in FCEUX: STATUS §3): the title screen's logo, Alfred off the sprite layer,
 * stage 1's screen as the cover, and the share picture.
 *   node --experimental-strip-types --no-warnings src/art.ts <out dir> [--title F] [--play F]
 * → logo.png, hero.png, cover.png, og.png, art.json; prints the logo's main colours for games.ts.
 * (Sky Shark's src/art.py in TypeScript: no Pillow here.)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, TRANSPARENT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from '../libs/kit/src/run.ts';
import { readFileSync } from 'node:fs';
import { level } from './level.ts';
import { renderLevel } from './render.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: number) => (args.includes(k) ? Number(args[args.indexOf(k) + 1]) : d);
const out = resolve(args.find((a) => !a.startsWith('--') && isNaN(Number(a))) ?? 'out/art');
mkdirSync(out, { recursive: true });
const TITLE = opt('--title', 9000);
const PLAY = opt('--play', 600);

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
// encodePng: 0xRRGGBB a pixel, TRANSPARENT (bit 24) for a clear one.
const png = (img: Img, scale = 1) =>
  encodePng(img.alpha ? Array.from(img.px, (c, i) => (img.alpha![i] ? c & 0xffffff : TRANSPARENT)) : img.px, img.w, img.h, scale);

const run = new Run();
run.to(TITLE);
const title: Img = { w: WIDTH, h: HEIGHT, px: run.m.ppu.pixels.slice() };
const back = title.px[0];
// The logo: the letters "ALFRED CHICKEN" in the band under the emblem (lines 120-170).
const lb = bbox(title, (i) => title.px[i] !== back, 0, 120, WIDTH, 170);
const logo = crop(title, lb.x, lb.y, lb.w, lb.h);
logo.px.forEach((c, i) => { if (c === back) logo.alpha![i] = 0; });
writeFileSync(`${out}/logo.png`, png(logo));
const counts = new Map<number, number>();
logo.px.forEach((c, i) => logo.alpha![i] && counts.set(c, (counts.get(c) ?? 0) + 1));
const hex = (c: number) => '#' + (c & 0xffffff).toString(16).padStart(6, '0');
console.log('logo', lb, 'colours', [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c, n]) => `${hex(c)}:${n}`).join(' '));

const play = new Run(); // a Run plays forward only: the play frame comes before the title
play.to(PLAY);
const snap = play.m.ppu.snapshot();
const sprites: Img = { w: WIDTH, h: HEIGHT, px: snap.sprites, alpha: Uint8Array.from(snap.sprites, (c) => (c > 0xffffff ? 0 : 255)) };
const opaque = (c: number) => c <= 0xffffff;
// Alfred: the sprites in the window around him on this frame (OAM 15-18: x 87-102, y 156-187).
const hb = bbox(sprites, (i) => opaque(sprites.px[i]), 84, 150, 108, 192);
const hero = crop(sprites, hb.x, hb.y, hb.w, hb.h);
writeFileSync(`${out}/hero.png`, png(hero));
console.log('hero', hb);
const cover: Img = { w: WIDTH, h: HEIGHT, px: snap.pixels.slice() };
writeFileSync(`${out}/cover.png`, png(cover));

// The share picture, 1200 × 630: the logo ×4 and Alfred ×6 on the site's dark at the left, two
// strips of the maps at the right (stage 1's cheese and stage 2's toy blocks), whole-pixel scales.
const og: Img = { w: 1200, h: 630, px: new Uint32Array(1200 * 630).fill(0x111111) };
const paste = (img: Img, x0: number, y0: number, s: number) => {
  for (let y = 0; y < img.h * s; y++)
    for (let x = 0; x < img.w * s; x++) {
      const i = Math.floor(y / s) * img.w + Math.floor(x / s);
      if (img.alpha && !img.alpha[i]) continue;
      if (x0 + x < og.w && y0 + y < og.h) og.px[(y0 + y) * og.w + x0 + x] = img.px[i];
    }
};
paste(logo, 40, 170, 4);
paste(hero, 40 + (logo.w * 4 - hero.w * 6) / 2, 170 + logo.h * 4 + 40, 6);
// A 256 × 630 strip of a map (src/maps.ts' picture, drawn again from the cartridge and its gfx).
const strip = (n: number, y0: number): Img => {
  const g = JSON.parse(readFileSync(`out/levels/gfx/${n}.json`, 'utf8'));
  const r = renderLevel(level(n), { chr: Buffer.from(g.chr, 'base64'), palette: Uint8Array.from(g.palette), bgBase: g.bgBase });
  return crop({ w: r.w, h: r.h, px: r.pixels }, 0, y0, 256, 630);
};
paste(strip(0, 500), 640, 0, 1);
paste(strip(16, 400), 920, 0, 1);
writeFileSync(`${out}/og.png`, png(og));
writeFileSync(`${out}/art.json`, JSON.stringify({ logo: { width: logo.w, height: logo.h }, hero: { width: hero.w, height: hero.h }, cover: { width: 256, height: 240 } }, null, 1));
console.log('cover, og.png, art.json in', out);
