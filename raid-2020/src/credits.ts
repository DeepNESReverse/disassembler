/**
 * Raid 2020's closing text — the only "credits" the game has: the ending scene `$87` (STATUS §2: "CONGRATULATIONS
 * SHADOW!", PRG `$0303B`, ASCII bytes (tile = byte - $37 for letters, `$25 $26 $27` = ! , .), `$0C` start, `$0D` line break, `$00` end) ends with
 * "RAID 2020 IS A WAUNG AND BURKE PRODUCTION". No staff roll follows (the scene just sits there).
 *
 * The scene cell `$0500` holds the next scene (visit.ts): when `$CEEF` (PRG `$4EEF`) first reads it with `$81`
 * (movie frame 29, our pad script's way into briefing 1) it is answered `$87` — the ending, at once. The page
 * is taken when its text is all drawn (frame 300), and checked against the cartridge's own text: the tiles on
 * the nametable, in order, equal the bytes of the text.
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/page-1.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from '../libs/kit/src/run.ts';
import { romFile } from '../libs/kit/src/rom.ts';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';

const TEXT = 0x303b; // PRG offset
const PAGE_FRAME = 300;

const run = new Run();
const m = run.m;
let poked = -1;
m.hooks.exec = (pc) => {
  if (poked < 0 && pc === 0xcef0 - 1 && m.prgOffset(pc) === 0x4eef && m.ram[0x500] === 0x81) {
    m.ram[0x500] = 0x87;
    poked = run.frame;
  }
};
run.to(PAGE_FRAME);

const prg = romFile().subarray(16);
const bytes: number[] = [];
for (let a = TEXT; prg[a] !== 0; a++) bytes.push(prg[a]);
/** The game's letter code: digits 0-9 = tiles 0-9, A-Z = tiles 10-35, `%` `&` `'` = tiles 37-39 ("!" "," "."), space = blank. */
const tile = (c: number) => (c >= 0x41 ? c - 0x37 : c >= 0x30 && c <= 0x39 ? c - 0x30 : c >= 0x25 && c <= 0x27 ? c : 250);
const glyph = (c: number) => ({ 0x25: '!', 0x26: ',', 0x27: '.' } as Record<number, string>)[c] ?? String.fromCharCode(c);
const lines = bytes
  .filter((b) => b !== 0x0c)
  .map((b) => (b === 0x0d ? '\n' : glyph(b)))
  .join('')
  .split('\n')
  .map((l) => l.trim())
  .filter(Boolean);
// The page read is the page shown: the nametable's non-blank tiles, in order, are the text's.
const want = bytes.filter((b) => b > 0x20).map(tile);
const nt = [...m.ppu.snapshot().nametables.subarray(0, 960)].filter((t) => t !== 250);
if (want.join() !== nt.join()) throw new Error('nametable differs from the ROM text');

mkdirSync('credits', { recursive: true });
writeFileSync('credits/page-1.png', encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
const json = {
  game: 'raid-2020',
  method: 'poke: scene cell $0500 = $87 when $CEEF (PRG $4EEF) first reads $81 (the way into briefing 1); the ending text is the only credit',
  trigger: { pokes: [{ address: '$0500', value: '$87', at: 'exec $CEEF with $0500 = $81' }], frames: PAGE_FRAME, pokedOnFrame: poked },
  read: 'nametable',
  encoding: 'ASCII ($41 = A, tile = byte - $37); $25 = "!", $26 = ",", $27 = "."; $0C start, $0D line break, $00 end; text at PRG $0303B',
  pages: [{ frame: PAGE_FRAME, png: 'page-1.png', lines }],
  roles: [{ role: 'PRODUCTION', names: ['WAUNG AND BURKE'] }],
  composer: null,
};
writeFileSync('credits/credits.json', JSON.stringify(json, null, 2) + '\n');
console.log(lines.join('\n'));
