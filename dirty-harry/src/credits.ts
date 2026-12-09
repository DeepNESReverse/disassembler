/**
 * Dirty Harry's credits are in its attract loop, no poke needed (game-kit/credits, ladder step 0): from power-on the
 * game shows the face and the title, then two blue pages — the legal page (MINDSCAPE PRESENTS ...) from frame ~828 and
 * "CREATED BY CHRIS GRAY ..." from frame ~1147 to ~1406 — and the loop repeats every 1 102 frames. Both pages are
 * drawn as bitmap tiles (every 8x8 piece of a line is its own tile, ~180-250 distinct tiles on a page), not letters
 * from a font, so there is no text table to read: the lines are read by eye from the pictures (`read: "by eye"`).
 * The frame of a page is 40 frames after its nametable and palette stop changing (a blue background, palette[0] = 2).
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/page-<n>.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Machine } from '../libs/kit/src/machine.ts';
import { romFile } from '../libs/kit/src/rom.ts';
import { game } from '../libs/kit/src/game.ts';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';

// Read by eye from credits/page-<n>.png (checked by zooming).
const LINES: string[][] = [
  ['MINDSCAPE PRESENTS', 'DIRTY HARRY', '(C) 1971 WARNER BROS. INC.', 'GAME COPYRIGHT 1990', 'GRAY MATTER INC.', 'ALL RIGHTS RESERVED', 'LICENSED BY NINTENDO', 'OF AMERICA INC.'],
  [
    'CREATED BY CHRIS GRAY',
    'PROGRAMMING BY', 'CHRIS GRAY', 'ED ZOLNIERYK',
    'GRAPHICS BY', 'ROB ANDERSON', 'DENNIS TURNER', 'CHRIS ARSENAULT',
    'THANKS TO', 'NICK GRAY', 'CHRISTINE TURNER', 'MARK FLITMAN', 'NICK EASTRIDGE',
    'MUSIC BY', 'STEVEN SAMLER', 'ELLIOT DELMAN',
  ],
];

const m = new Machine(romFile(), game().machine);
mkdirSync('credits', { recursive: true });
const pages: { frame: number; png: string; lines: string[] }[] = [];
let prev = '';
let last = 0;
let taken = false;
for (let f = 0; f < 1500 && pages.length < 2; f++) {
  m.frame(0);
  const s = m.ppu.snapshot();
  const key = [...s.nametables.subarray(0, 960)].join(',') + s.palette.join(',');
  if (key !== prev) (last = f), (taken = false);
  else if (f - last === 40 && !taken && s.palette[0] === 2) {
    taken = true;
    const n = pages.length + 1;
    writeFileSync(`credits/page-${n}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
    pages.push({ frame: f, png: `page-${n}.png`, lines: LINES[n - 1] });
  }
  prev = key;
}

const roles = [
  { role: 'CREATED BY', names: ['CHRIS GRAY'] },
  { role: 'PROGRAMMING BY', names: ['CHRIS GRAY', 'ED ZOLNIERYK'] },
  { role: 'GRAPHICS BY', names: ['ROB ANDERSON', 'DENNIS TURNER', 'CHRIS ARSENAULT'] },
  { role: 'THANKS TO', names: ['NICK GRAY', 'CHRISTINE TURNER', 'MARK FLITMAN', 'NICK EASTRIDGE'] },
  { role: 'MUSIC BY', names: ['STEVEN SAMLER', 'ELLIOT DELMAN'] },
];
const json = {
  game: 'dirty-harry',
  method: 'none needed: the attract loop from power-on shows the legal page (frame ~868) and the credits page (frame ~1187); pages taken 40 frames after the nametable stops changing',
  trigger: { frames: pages.at(-1)?.frame ?? 0 },
  read: 'by eye',
  encoding: 'bitmap tiles: every 8x8 piece of a text line is its own tile (no font)',
  pages,
  roles,
  composer: roles.find((r) => r.role === 'MUSIC BY')!.names,
};
writeFileSync('credits/credits.json', JSON.stringify(json, null, 2) + '\n');
console.log(pages.map((p) => `${p.png} frame ${p.frame}`).join('\n'), '\ncomposer:', json.composer);
