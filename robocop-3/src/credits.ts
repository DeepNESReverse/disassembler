/**
 * RoboCop 3 has no credits screen; the staff are the default names of the HIGHSCORES table, which comes up after the
 * ending picture (step 4 of game-kit/credits/PROMPT.md: the TAS ends in level 5's computer room, STATUS §2, and the game goes on).
 *
 * Run the TAS to movie frame 18 500, let the pads go and run on: the explosion picture, then the HIGHSCORES screen. Its names are
 * the ROM's own list at PRG $15A9C/$1FC9A ("G.HARRISON", "S.NICOL", "S.CROW", "H.BINNS"/"J.BONAR", "J.TEL"; tile $01-$1A =
 * A-Z, $24 = '.'), checked here against the nametable rows. No role is on the screen, so no composer is named.
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/page-1.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';
import { romFile } from './rom.ts';

const OUT = 'credits';
const prg = romFile().subarray(16);
const glyph = (t: number) => (t >= 1 && t <= 26 ? String.fromCharCode(0x40 + t) : t === 0x24 ? '.' : t === 0 || t === 0x40 ? ' ' : '·');
/** The names of the ROM's default table (the run of `[hi-score, name]` records at $1FC80 and $15A9C), as written there. */
const romNames = ['G.HARRISON', 'S.NICOL', 'S.CROW', 'J.BONAR', 'J.TEL', 'H.BINNS'];
for (const n of romNames) {
  const tiles = [...n].map((c) => (c === '.' ? 0x24 : c.charCodeAt(0) - 0x40));
  let ok = false;
  for (let i = 0; i + tiles.length < 0x20000 && !ok; i++) ok = tiles.every((t, k) => prg[i + k] === t);
  if (!ok) throw new Error(`${n} is not in the ROM`);
}

const run = new Run();
const m = run.m;
run.to(18500);
mkdirSync(OUT, { recursive: true });
const rows = () => {
  const nt = m.ppu.snapshot().nametables;
  const out: string[] = [];
  for (let r = 0; r < 30; r++) {
    let s = '';
    for (let c = 0; c < 32; c++) s += glyph(nt[r * 32 + c]);
    out.push(s.replace(/·/g, ' ').trim());
  }
  return out;
};
let shot = '';
let lines: string[] = [];
let at = -1;
for (let i = 0; i < 4000; i++) {
  m.frame(m.nes.buttons);
  if (i % 4) continue;
  const r = rows();
  const found = r.filter((l) => /^[A-Z]\.[A-Z]+/.test(l.replace(/^.*?\d+\s+/, '').trim()) || /[A-Z]\.[A-Z]{3}/.test(l));
  if (found.length >= 4) {
    // the table is whole: photographed 20 frames later (it fades/twinkles in)
    for (let k = 0; k < 20; k++) m.frame(0);
    shot = 'page-1.png';
    writeFileSync(`${OUT}/${shot}`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
    lines = rows().filter((l) => /HIGHSCORES|\d/.test(l) || /[A-Z]\.[A-Z]{2,}/.test(l));
    at = run.frame;
    break;
  }
}
const onScreen = lines.map((l) => l.replace(/^.*?(\S+\.\S+)\s*$/, '$1')).filter((l) => /[A-Z]\.[A-Z]/.test(l));
const names = romNames.filter((n) => lines.some((l) => l.includes(n)));
writeFileSync(
  `${OUT}/credits.json`,
  JSON.stringify(
    {
      game: 'robocop-3',
      method: 'end of the TAS (movie frame 18 500) plus the ending running on its own; the credits are the default names of the HIGHSCORES table (no credits screen exists)',
      trigger: { tasFrame: 18500, frames: at - 18500 },
      read: 'nametable',
      encoding: 'tile $01-$1A = A-Z, $24 = ".", $00 space; names at PRG $1FC9A and $15A9C',
      note: 'staff initials and surnames only, no roles; not a credits roll',
      pages: [{ frame: at, png: shot, lines }],
      roles: [{ role: '(default high-score names; no role on screen)', names }],
      composer: null,
    },
    null,
    2,
  ) + '\n',
);
console.log(`high scores at movie frame ${at}`);
console.log(lines.join('\n'));
console.log('names found on screen:', names, onScreen);
