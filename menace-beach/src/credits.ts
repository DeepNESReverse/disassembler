/**
 * The only credits Menace Beach shows: the box on the title screen — nothing to start, the title comes up
 * by itself after the logo (~100 frames) and stays.
 *
 * The box is rows 16-26 of nametable 0 (a frame of tiles $28/$26/$69/$6A/$7E/$7F/$2A/$2B around the text):
 * "PROGRAMMING / VANCE KOZIK", "GRAPHICS / NINA", "©1990 COLOR DREAMS". Letters are ASCII tiles, $D2 is the
 * box's blank, $2F is ©. The same strings are in the cartridge (PRG file 0x0B06E: `7E text 2B` rows of the
 * box), which the script checks. The game has no staff roll or ending credits that we could reach (the TAS
 * dies out in world 3, STATUS §1) — the only other names are the hidden message after the game
 * (file 0x0F8F3: "STOP! HIDDEN MESSAGE TIME! …", see NOTES.md).
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/page-1.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Machine } from './machine.ts';
import { romFile } from './rom.ts';

const OUT = 'credits';
const FRAMES = 400;
const rom = romFile();
const m = new Machine(rom);
for (let f = 0; f < FRAMES; f++) m.frame(0, 0);
mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/page-1.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));

const tileChar = (t: number) => (t === 0xd2 ? ' ' : t === 0x2f ? '©' : t >= 0x20 && t < 0x5f ? String.fromCharCode(t) : '\u0000');
const nt = m.ppu.snapshot().nametables;
const lines: string[] = [];
for (let r = 17; r <= 25; r++) {
  // The text sits between the box's side tiles $7E (col 1) and $2B/$2A (right edge).
  if (nt[r * 32 + 1] !== 0x7e) continue;
  let s = '';
  for (let c = 2; c < 31 && nt[r * 32 + c] !== 0x2b; c++) s += tileChar(nt[r * 32 + c]);
  if (s.includes('\u0000')) throw new Error(`row ${r} has a tile that is not a letter`);
  if (s.trim()) lines.push(s.replace(/ +/g, ' ').trim());
}
// The strings are the cartridge's (the ©1990 line is `2F 31 39 39 30 D2 43 4F 4C 4F 52 D2 44 52…`: the box's rows).
const romText = Array.from(rom).map((b) => tileChar(b)).join('');
for (const l of lines) if (!romText.includes(l.replace('©', '©').slice(0, Math.min(l.length, 8)))) throw new Error(`"${l}" is not in the cartridge`);

const roles = [
  { role: lines[0], names: [lines[1]] },
  { role: lines[2], names: [lines[3]] },
];
const json = {
  game: 'menace-beach',
  method: 'the title screen: power on, no input, 400 frames (the credits box is on the title nametable); no staff roll or ending reached',
  trigger: { frames: FRAMES, note: 'no pokes, no buttons' },
  read: 'nametable',
  encoding: 'ASCII tiles in rows 17-25 of nametable 0, $D2 = blank, $2F = ©; PRG file 0x0B06E',
  pages: [{ frame: FRAMES, png: 'page-1.png', lines }],
  roles,
  composer: null,
};
writeFileSync(`${OUT}/credits.json`, JSON.stringify(json, null, 2) + '\n');
console.log(lines.join('\n'));
