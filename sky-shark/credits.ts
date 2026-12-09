/**
 * Sky Shark's credit pages: the title's attract cycle shows them by itself — no poke, no input (game-kit/credits/PROMPT.md).
 *
 * Power on and wait. The title (the text list at PRG $0830-$095E, drawn with `$81 x y <text>` records:
 * letters $0A-$23 = A-Z, digits $00-$09, $28 = space, $24 = '.') shows, in turn, the copyright / CONVERSION
 * SOFTWARE CREATIONS page at once (frame ~20), HIGH SCORES (~430) and the PROGRAMMER / ARTIST / MUSICIAN page
 * (~860). The tile codes the game writes are those same codes, so the nametable is read back with the same table
 * and each page's lines are checked against the ROM's own text list ($81 records).
 *   node --experimental-strip-types --no-warnings credits.ts
 * → credits/credits.json and credits/page-<n>.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from './libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from './libs/nes/src/ppu.ts';
import { Machine } from './libs/kit/src/machine.ts';
import { romFile } from './libs/kit/src/rom.ts';
import { game } from './libs/kit/src/game.ts';

const OUT = 'credits';
const prg = romFile().subarray(16);
const ch = (c: number) => (c < 10 ? String(c) : c < 0x24 ? String.fromCharCode(0x41 + c - 10) : c === 0x28 ? ' ' : c === 0x24 ? '.' : '?');

/** Every `$81 x y text…` record of the title's list (PRG $0830-$0960): the text and where it goes. */
const records: { x: number; y: number; text: string }[] = [];
for (let o = 0x830; o < 0x960; o++) {
  if (prg[o] !== 0x81) continue;
  const x = prg[o + 1];
  const y = prg[o + 2];
  let t = '';
  let p = o + 3;
  while (p < 0x960 && prg[p] < 0x80) t += ch(prg[p++]);
  if (t.length >= 3 && x < 32 && y < 30) records.push({ x, y, text: t });
}

const m = new Machine(romFile(), game().machine);
const rowsNow = () => {
  const nt = m.ppu.snapshot().nametables;
  const rows: string[] = [];
  for (let r = 0; r < 30; r++) {
    let s = '';
    for (let c = 0; c < 32; c++) s += ch(nt[r * 32 + c]);
    rows.push(s);
  }
  return rows;
};

/** The pages, as the sets of lines that must be on the screen together. */
const PAGES = [
  { lines: ['1988 TAITO AMERICA CORP.', 'LICENSED  BY', 'NINTENDO OF AMERICA INC.', 'CONVERSION', 'SOFTWARE CREATIONS'] },
  { lines: ['PROGRAMMER', 'STEPHEN  RUDDY', 'ARTIST', 'ANDREW THRELFALL', 'MUSICIAN', 'TIM FOLLIN'] },
];

mkdirSync(OUT, { recursive: true });
const pages: { frame: number; png: string; lines: string[] }[] = [];
const firstSeen: (number | null)[] = PAGES.map(() => null);
let frame = 0;
for (; frame < 4000 && pages.length < PAGES.length; frame++) {
  m.frame(0);
  const rows = rowsNow().map((r) => r.trim());
  PAGES.forEach((pg, i) => {
    if (firstSeen[i] === null && pg.lines.every((l) => rows.includes(l))) firstSeen[i] = frame;
    // taken 30 frames after the page is whole (a fade or a palette change is over)
    if (firstSeen[i] !== null && frame === firstSeen[i]! + 30 && !pages.some((p) => p.png === `page-${i + 1}.png`)) {
      const png = `page-${i + 1}.png`;
      writeFileSync(`${OUT}/${png}`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
      pages.push({ frame, png, lines: pg.lines });
    }
  });
}
// Each line of a page is a record in the ROM's own list.
for (const p of pages)
  for (const l of p.lines) if (!records.some((r) => r.text.trim() === l)) console.log(`not in the ROM list as such: ${l}`);

const roles = [
  { role: 'PROGRAMMER', names: ['STEPHEN  RUDDY'] },
  { role: 'ARTIST', names: ['ANDREW THRELFALL'] },
  { role: 'MUSICIAN', names: ['TIM FOLLIN'] },
  { role: 'CONVERSION', names: ['SOFTWARE CREATIONS'] },
];
const composer = roles.filter((r) => /MUSIC/.test(r.role)).flatMap((r) => r.names);
writeFileSync(
  `${OUT}/credits.json`,
  JSON.stringify(
    {
      game: 'sky-shark',
      method: 'no poke: the title attract cycle shows the credit pages by itself (frame ~20 and ~860 from power-on, no input)',
      trigger: { pokes: [], frames: frame, firstSeen },
      read: 'nametable',
      encoding: 'digits $00-$09, A-Z $0A-$23, "." $24, space $28; title text list at PRG $0830-$095E ($81 x y text)',
      pages,
      roles,
      composer: composer.length ? composer : null,
    },
    null,
    2,
  ) + '\n',
);
console.log(`${pages.length} pages, frames ${frame}, first seen ${firstSeen}`);
for (const p of pages) console.log(`-- ${p.png} (frame ${p.frame})\n  ${p.lines.join('\n  ')}`);
console.log('composer:', composer);
