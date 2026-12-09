/**
 * The ending and the staff roll of TMNT III (The Manhattan Project), from the end of the TAS — no poke.
 *
 * The movie ends in the last fight (STATUS §2); the game plays on by itself: Super Shredder's death, the
 * flying island, "CONGRATULATIONS !", a cast parade (a scene of each character), then the staff roll: the
 * names scroll up a black screen (vertical scroll of one nametable, 8 px a row). So the run to movie frame
 * 97 137 (kept on disk by state-cache.ts) is followed by ~9 500 frames with no button pressed.
 *
 * The text is in the cartridge, PRG file 0x17667…0x177FF: `80`, then items `col text 20` — a column byte, the
 * letters and `20` ends the item; tiles `$66-$6E`, `$70-$7E` … between items are picture tiles (the
 * director's name and the Konami logo are drawn, not typed). A..Z = tile `$90-$A9`, `$00` a space, `$AB` '.',
 * `$B5` '"'. A frame is taken each time ~200 px of new roll have scrolled in (the picture rows are not text
 * and are read by eye); every text row on a page is looked up in the cartridge's items.
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/page-<n>.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { romFile } from './rom.ts';
import { runAt } from './state-cache.ts';

const OUT = 'credits';
const TAS_END = 97137;

const rom = romFile();
const tileChar = (t: number) =>
  t === 0 ? ' ' : t >= 0x90 && t <= 0xa9 ? String.fromCharCode(0x41 + t - 0x90) : t === 0xab ? '.' : t === 0xb5 ? '"' : '\u0000';

// The cartridge's items: `col text 20`, text bytes that are letters/space/./".
const cart: string[] = [];
for (let i = 0x17667; i < 0x17805; ) {
  i++; // the column byte
  let s = '';
  let ok = true;
  for (; rom[i] !== 0x20 && i < 0x17805; i++) {
    const c = tileChar(rom[i]);
    if (c === '\u0000') ok = false;
    s += c;
  }
  i++; // the $20
  if (ok && s.trim()) cart.push(s.trim());
}
const cartSet = new Set(cart);

const run = runAt(TAS_END);
const m = run.m;
mkdirSync(OUT, { recursive: true });

/** The text rows fully on the screen now, top to bottom: the roll is one nametable plane scrolled by `lineY`. */
function visibleLines() {
  const nt = m.ppu.snapshot().nametables;
  const rows: { y: number; text: string }[] = [];
  for (let l = 0; l < 233; l++) {
    const py = m.lineY[l];
    if (py & 7) continue;
    if (l > 0 && m.lineY[l - 1] === py) continue;
    const r = (py >> 3) % 60; // plane row; rows 30-59 are the second vertical nametable
    const page = r < 30 ? 0 : 2;
    let s = '';
    for (let c = 0; c < 32; c++) s += tileChar(nt[page * 1024 + (r % 30) * 32 + c]);
    // Only what the screen shows: the picture has lit pixels in the row's 8 lines (the bottom lines are blanked).
    const px = m.ppu.pixels;
    let lit = false;
    for (let q = l * WIDTH; q < (l + 8) * WIDTH && !lit; q++) lit = px[q] !== px[q - (q % WIDTH)];
    if (s.trim() && lit) rows.push({ y: l, text: s.replace(/ +/g, ' ').trim() });
  }
  return rows;
}

const pages: { frame: number; png: string; lines: string[] }[] = [];
let started = -1;
let lastY = 0;
let scrolled = 0;
let sinceMove = 0;
const take = (frame: number) => {
  const lines = visibleLines().map((r) => r.text).filter((t) => cartSet.has(t));
  if (!lines.length) return;
  const png = `page-${pages.length + 1}.png`;
  writeFileSync(`${OUT}/${png}`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
  pages.push({ frame, png, lines });
  scrolled = 0;
};
for (let i = 1; i <= 16000; i++) {
  run.m.frame(0, 0);
  const frame = TAS_END + i;
  if (started < 0) {
    if (visibleLines().some((r) => r.text === 'STAFF')) {
      started = frame;
      lastY = m.lineY[0];
    }
    continue;
  }
  const y = m.lineY[0];
  const step = (y - lastY + 480) % 480;
  lastY = y;
  scrolled += step < 240 ? step : 0;
  sinceMove = step ? 0 : sinceMove + 1;
  if (scrolled >= (pages.length ? 200 : 56)) take(frame); // the first page once STAFF is fully in
  if (sinceMove === 40 && scrolled > 0) take(frame); // the roll stopped
  if (sinceMove > 600) break;
}

// Every item of the cartridge's list (that is text) was on a page.
const shown = new Set(pages.flatMap((p) => p.lines));
for (const c of cart) if (!shown.has(c)) throw new Error(`"${c}" is in the cartridge's list but on no page`);

/** Roles: headings end in " BY"; the names follow up to the next heading. The closing quote line is not a role. */
const roles: { role: string; names: string[] }[] = [];
const seen = new Set<string>();
let closing = false;
for (const p of pages) for (const l of p.lines) {
  if (seen.has(l)) continue;
  seen.add(l);
  if (l === 'STAFF') continue;
  if (/THANK YOU FOR|YOUR PLAYING/.test(l)) { closing = true; continue; }
  if (/ BY$/.test(l)) { roles.push({ role: l, names: [] }); closing = false; }
  else if (roles.length && !closing) roles[roles.length - 1].names.push(l);
}
// Two names are pictures, not tiles of letters (read by eye from page-4.png and page-6.png): the director's,
// in kana, and the Konami logo with its copyright sign.
roles.find((r) => r.role === 'DIRECTED BY')!.names.push('くうねるあそぶ');
roles.find((r) => r.role === 'PRESENTED BY')!.names.push('KONAMI');
const composer = roles.filter((r) => /MUSIC|COMPOS/.test(r.role)).flatMap((r) => r.names);
const json = {
  game: 'teenage-mutant-ninja-turtles-3',
  method: 'end of the TAS: run to movie frame 97137 (state-cache) and press nothing; the game plays the ending, the cast and the staff roll by itself',
  trigger: { tasFrame: TAS_END, frames: pages[pages.length - 1].frame - TAS_END, note: 'no pokes, no buttons after the movie' },
  read: 'nametable (text); the director’s name and the Konami logo are tile pictures, read by eye',
  encoding: 'A-Z = tile $90-$A9, space $00, "." $AB, quote $B5; PRG file 0x17667: items `col text 20`',
  pages,
  roles,
  composer: composer.length ? composer : null,
};
writeFileSync(`${OUT}/credits.json`, JSON.stringify(json, null, 2) + '\n');
for (const p of pages) console.log(`-- ${p.png} (frame ${p.frame})\n  ${p.lines.join('\n  ')}`);
console.log('roles', JSON.stringify(roles));
