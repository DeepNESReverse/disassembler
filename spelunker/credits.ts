/**
 * Spelunker (Japan) — no staff credits: the title's copyright block and the ending's CONGRATULATIONS are all the text there is
 * (ROM search with game-kit/credits/romtext.py: only "MICRO GRAPHIC IMAGE / IREM CORP. / LICENSED FROM BRODERBUND" and
 * "CONGRATULATIONS … ANOTHER ADVENTURE", PRG $5880-$5AB0, tile code of "A" = $3A, $28 '.', $00 space).
 * This script reads those lines straight from the cartridge and photographs the title that shows them (power on, no input).
 *   node --experimental-strip-types --no-warnings credits.ts
 * → credits/credits.json ({ none: true }) and credits/title.png
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { Nes, parseRom } from './libs/nes/src/nes.ts';
import { Ppu, HEIGHT, WIDTH } from './libs/nes/src/ppu.ts';
import { encodePng } from './libs/nes/src/png.ts';

const romBytes = new Uint8Array(readFileSync(`${homedir()}/roms/dendy/nes/Spelunker (Japan).nes`));
const prg = romBytes.subarray(16);
// Lines of the text block at PRG $5880: letters $3A-$53 = A-Z, $0E "'", $0F "!", $28 '.', $5E '.', $5F '(c)'.
const glyph = (b: number) => (b >= 0x3a && b <= 0x53 ? String.fromCharCode(0x41 + b - 0x3a) : ({ 0x0e: "'", 0x0f: '!', 0x5e: '.', 0x5f: '(c)', 0x28: '.' } as Record<number, string>)[b] ?? null);
const lines: string[] = [];
let cur = '';
for (let o = 0x5880; o < 0x5ab0; o++) {
  const b = prg[o];
  const g = b === 0 ? ' ' : /^[0-9]$/.test(String(b)) && b <= 9 ? String(b) : glyph(b);
  if (g === null) { if (cur.trim()) lines.push(cur.trim().replace(/\s+/g, ' ')); cur = ''; continue; }
  cur += g;
  if (b === 0 && cur.endsWith('  ') && cur.trim()) { lines.push(cur.trim().replace(/\s+/g, ' ')); cur = ''; }
}
const text = lines.filter((l) => /[A-Z]{4}/.test(l));

// The title on the headless NES: power on and wait.
const cart = parseRom(romBytes);
const nes = new Nes(cart);
const ppu = new Ppu(cart, nes.mapper);
nes.ppu = ppu;
for (let f = 0; f < 400; f++) nes.runFrame();
mkdirSync('credits', { recursive: true });
writeFileSync('credits/title.png', encodePng(ppu.pixels, WIDTH, HEIGHT, 1));
writeFileSync(
  'credits/credits.json',
  JSON.stringify(
    {
      game: 'spelunker',
      none: true,
      method: 'ROM text search (romtext.py: STAFF MUSIC SOUND PROGRAM DESIGN DIRECTOR PRODUCER GRAPHIC PRESENTED THANK SPECIAL COMPOSER) — only the copyright block and the ending message; the TAS ending not run (NOTES.md)',
      pages: [],
      roles: [],
      composer: null,
      textInRom: text,
    },
    null,
    2,
  ) + '\n',
);
console.log(text.join('\n'));
