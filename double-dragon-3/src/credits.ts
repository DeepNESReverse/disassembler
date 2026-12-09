/**
 * The ending's staff pages of Double Dragon III, from the end of the TAS — no poke needed.
 *
 * Xipo-style TAS (STATUS §1) ends with the woman on the throne beaten; the game plays on by itself: a
 * picture and a few lines of epilogue for each hero, then four staff pages over the three stones, then
 * "The End". So the run to movie frame 36 286 (kept on disk by state-cache.ts) is followed by ~5 000
 * frames with no button pressed.
 *
 * The staff text is ASCII in the cartridge, PRG file 0x1F504-0x1F5CB (bank 15 at $E000-ish; the bank is
 * not needed): per page `00 lo hi text` (the first item) then `01 lo hi text` (the rest), where lo/hi is
 * the PPU address the text is written at. The tile is the ASCII byte, so a page is "on the screen" when
 * every item of the list is in the nametable at its address; the frame is the brightest one while the
 * whole page is there (it fades in and out).
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/page-<n>.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { romFile } from './rom.ts';
import { runAt } from './state-cache.ts';

const OUT = 'credits';
const TAS_END = 36286;
const LIST = [0x1f504, 0x1f5cc]; // file offsets: the list of staff pages

const rom = romFile();
type Item = { ppu: number; bytes: number[]; text: string };
const pagesRom: Item[][] = [];
for (let i = LIST[0]; i < LIST[1]; ) {
  const kind = rom[i];
  const ppu = rom[i + 1] | (rom[i + 2] << 8);
  let j = i + 3;
  const bytes: number[] = [];
  for (; j < LIST[1] && rom[j] !== 0 && rom[j] !== 1; j++) bytes.push(rom[j]);
  // A text byte of $00 or $01 cannot occur: they are the list's own markers.
  if (kind === 0) pagesRom.push([]);
  pagesRom[pagesRom.length - 1].push({ ppu, bytes, text: String.fromCharCode(...bytes) });
  i = j;
}

const run = runAt(TAS_END);
mkdirSync(OUT, { recursive: true });
const done: { frame: number; png: string; lines: string[] }[] = [];
let k = 0; // the page being waited for
let best: { frame: number; png: Uint8Array; lit: number } | null = null;
const complete = (page: Item[], nt: Uint8Array) => page.every((it) => it.bytes.every((b, n) => nt[it.ppu - 0x2000 + n] === b));
for (let i = 1; i <= 9000 && k < pagesRom.length; i++) {
  run.m.frame(0, 0);
  const nt = run.m.ppu.snapshot().nametables;
  if (complete(pagesRom[k], nt)) {
    // The page fades in and out: the picture to keep is the brightest one while the page is whole.
    const px = run.m.ppu.pixels;
    let lit = 0;
    for (let q = 0; q < px.length; q++) lit += px[q];
    if (!best || lit >= best.lit) best = { frame: TAS_END + i, png: px.slice(), lit };
  }
  else if (best) {
    const png = `page-${k + 1}.png`;
    writeFileSync(`${OUT}/${png}`, encodePng(best.png, WIDTH, HEIGHT, 1));
    done.push({ frame: best.frame, png, lines: pagesRom[k].map((it) => it.text) });
    best = null;
    k++;
  }
}
if (best && k < pagesRom.length) {
  const png = `page-${k + 1}.png`;
  writeFileSync(`${OUT}/${png}`, encodePng(best.png, WIDTH, HEIGHT, 1));
  done.push({ frame: best.frame, png, lines: pagesRom[k].map((it) => it.text) });
  k++;
}
if (k !== pagesRom.length) throw new Error(`only ${k} of ${pagesRom.length} pages came on the screen`);

/** Roles: "( X )" is a heading, the items under it its names. */
const roles: { role: string; names: string[] }[] = [];
for (const p of done) for (const l of p.lines) {
  const h = /^\( (.*) \)$/.exec(l);
  if (h) roles.push({ role: h[1], names: [] });
  else roles[roles.length - 1].names.push(l);
}
const composer = roles.filter((r) => /MUSIC|COMPOS/.test(r.role)).flatMap((r) => r.names);
const json = {
  game: 'double-dragon-3',
  method: 'end of the TAS: run to movie frame 36286 (state-cache) and press nothing; the game plays the epilogue and the staff pages by itself',
  trigger: { tasFrame: TAS_END, frames: done[done.length - 1].frame - TAS_END, note: 'no pokes, no buttons after the movie' },
  read: 'nametable',
  encoding: 'ASCII (tile = byte); the list at file 0x1F504: 00 lo hi text = first item of a page, 01 lo hi text = next item (lo/hi = PPU address)',
  pages: done,
  roles,
  composer: composer.length ? composer : null,
};
writeFileSync(`${OUT}/credits.json`, JSON.stringify(json, null, 2) + '\n');
for (const p of done) console.log(`-- ${p.png} (frame ${p.frame})\n  ${p.lines.join('\n  ')}`);
console.log('composer:', json.composer);
