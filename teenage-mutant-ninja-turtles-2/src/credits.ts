/**
 * The ending and the staff roll of TMNT II (The Arcade Game), from the end of the TAS — no poke.
 *
 * The TAS's last frame (STATUS §2) is in Shredder's fight; the game plays on by itself: the
 * Technodrome blows up, an epilogue (text on black), then the roll — each credit line is a ticker in the
 * sign of a skyline picture: it types in letter by letter on the right of a 16-tile window (row 18, columns
 * 12-27 of nametable 0; row 19 is the letters' lower half), stands whole for ~200 frames, and scrolls out
 * to the left. So the run to movie frame 97 405 (kept on disk by state-cache.ts) is followed by ~9 000
 * frames with no button pressed.
 *
 * The text is ASCII in the cartridge, PRG file 0x274FC-…: lines of 32 characters ended `$FE $C0`
 * ($F3 is a pause inside "K.YA·MASHITA", $F0 $F2 the closing laugh's glyphs). On the screen a letter is
 * the tile `$C0 + n` for A-N, `$E0 + n-14` for O-Z, `$EC` '!', `$ED` '.', `$00` a space. A line is "on the
 * screen" when row 18 of the window reads exactly one line of the cartridge's list; the frame kept is the
 * last one of the hold (just before the line starts to scroll out).
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/page-<n>.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { romFile } from './rom.ts';
import { runAt } from './state-cache.ts';

const OUT = 'credits';
const TAS_END = 97405;
const ROW = 18;
const COLS = [12, 28]; // the sign's window: columns 12-27

const rom = romFile();
// The cartridge's list: from CONGRATULATIONS! to PRESENTED BY / ULTRA, lines ended `FE C0`.
const start = rom.findIndex((_, i) => String.fromCharCode(...rom.subarray(i, i + 16)) === 'CONGRATULATIONS!');
const cart: string[] = [];
{
  let cur = '';
  for (let i = start; i < start + 900; i++) {
    const b = rom[i];
    if (b === 0xfe) {
      if (cur.trim()) cart.push(cur.trim());
      cur = '';
      i++; // the $C0
      if (cart[cart.length - 1] === 'ULTRA') break;
    } else if (b >= 0x20 && b < 0x7f) cur += String.fromCharCode(b);
  }
}

const tileChar = (t: number) =>
  t === 0 ? ' ' : t >= 0xc0 && t <= 0xcd ? String.fromCharCode(0x41 + t - 0xc0) : t >= 0xe0 && t <= 0xeb ? String.fromCharCode(0x4f + t - 0xe0) : t === 0xec ? '!' : t === 0xed ? '.' : '\u0000';

const run = runAt(TAS_END);
mkdirSync(OUT, { recursive: true });
const pages: { frame: number; png: string; lines: string[] }[] = [];
let cur = '';
let since = 0;
let held: { frame: number; png: Uint8Array } | null = null;
let after = 0;
const lineSet = new Set(cart.map((c) => c.replace(/ +/g, ' ')));
for (let i = 1; i <= 14000; i++) {
  run.m.frame(0, 0);
  const nt = run.m.ppu.snapshot().nametables;
  let s = '';
  for (let c = COLS[0]; c < COLS[1]; c++) s += tileChar(nt[ROW * 32 + c]);
  s = s.trim().replace(/ +/g, ' ');
  if (s === cur) since++;
  else {
    // The held line ends: keep it if it is one of the cartridge's lines and was whole for a while.
    if (held && lineSet.has(cur) && since > 60 && pages[pages.length - 1]?.lines[0] !== cur) {
      const png = `page-${pages.length + 1}.png`;
      writeFileSync(`${OUT}/${png}`, encodePng(held.png, WIDTH, HEIGHT, 1));
      pages.push({ frame: held.frame, png, lines: [cur] });
    }
    cur = s;
    since = 0;
    held = null;
  }
  if (lineSet.has(cur)) held = { frame: TAS_END + i, png: run.m.ppu.pixels.slice() };
  if (pages.length && pages[pages.length - 1].lines[0] === 'ULTRA' && ++after > 900) break;
}
if (held && lineSet.has(cur) && since > 60 && pages[pages.length - 1]?.lines[0] !== cur) {
  const png = `page-${pages.length + 1}.png`;
  writeFileSync(`${OUT}/${png}`, encodePng(held.png, WIDTH, HEIGHT, 1));
  pages.push({ frame: held.frame, png, lines: [cur] });
}
const got = pages.map((p) => p.lines[0]);
for (const c of cart) if (!got.includes(c.replace(/ +/g, ' '))) throw new Error(`"${c}" is in the cartridge's list but never stood whole on the sign`);

/** Roles: after "T.M.N.T. STAFF" the lines come in pairs, a role and its name. */
const body = got.slice(got.indexOf('T.M.N.T. STAFF') + 1);
const roles: { role: string; names: string[] }[] = [];
for (let k = 0; k + 1 < body.length; k += 2) roles.push({ role: body[k], names: [body[k + 1]] });
const composer = roles.filter((r) => /MUSIC|COMPOS/.test(r.role)).flatMap((r) => r.names);
const json = {
  game: 'teenage-mutant-ninja-turtles-2',
  method: 'end of the TAS: run to movie frame 97405 (state-cache) and press nothing; the game plays the ending, the epilogue and the roll by itself',
  trigger: { tasFrame: TAS_END, frames: pages[pages.length - 1].frame - TAS_END, note: 'no pokes, no buttons after the movie' },
  read: 'nametable',
  encoding: 'ASCII in PRG (file 0x274FC…, lines of 32 chars ended FE C0); sign tiles A-N = $C0-$CD, O-Z = $E0-$EB, ! = $EC, . = $ED, space = $00',
  pages,
  roles,
  composer: composer.length ? composer : null,
};
writeFileSync(`${OUT}/credits.json`, JSON.stringify(json, null, 2) + '\n');
for (const p of pages) console.log(`-- ${p.png} (frame ${p.frame}) ${p.lines.join(' / ')}`);
console.log('composer:', json.composer);
