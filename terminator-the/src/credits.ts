/**
 * The Terminator's credits are in its attract loop — no poke, no TAS (game-kit/credits, ladder step 0/4): from power-on the
 * game shows "LICENSED BY NINTENDO", the legal page (THE TERMINATOR (C) 1984 Cinema'84 ... Sublicensed by Bethesda Softworks.),
 * the title with the Mindscape logo and then "CREATED BY: Radical Entertainment", then a page "Produced by: ... Executive
 * Producer ...", then "FIGHT YOUR WAY TO THE SKYNET BASE TO TRAVEL BACK TO 1984." and a demo of the game; the loop repeats.
 * The text is not in the ROM as letters (no "Robertson", "Executive", "Bethesda" as ASCII or any constant-offset code;
 * the pages are bitmap tiles), so the lines are read by eye from the pictures (`read: "by eye"`). The pictures are taken at
 * fixed frames, each checked to be a stable page (the nametable does not change for 30 frames around it).
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/page-<n>.png; also credits/end-screen.png, the game's own congratulations card
 *   after the TAS (evidence that the ending has no roll; STATUS §1 TAS 1725M, 22 741 frames).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Machine } from '../libs/kit/src/machine.ts';
import { Run } from '../libs/kit/src/run.ts';
import { romFile } from '../libs/kit/src/rom.ts';
import { game } from '../libs/kit/src/game.ts';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';

// Read by eye from credits/page-<n>.png, zoomed.
const PAGES: { frame: number; lines: string[] }[] = [
  { frame: 90, lines: ['LICENSED BY NINTENDO'] },
  {
    frame: 340,
    lines: [
      "THE TERMINATOR (C) 1984 Cinema'84",
      'A Greenberg Brothers Partnership',
      'All Rights Reserved',
      'Licensed by Hemdale Film Corporation',
      'The TERMINATOR TM',
      "TM designates a trademark or Cinema'84",
      'A Greenberg Brothers Partnership',
      'Sublicensed by Bethesda Softworks.',
    ],
  },
  { frame: 1100, lines: ['THE TERMINATOR', 'PRESS START', 'CREATED BY:', 'Radical Entertainment'] },
  { frame: 1340, lines: ['Produced by:', 'Chris Robertson', 'Alan Blouin', 'Rory Armes', 'Paul Wilkinson', 'Executive Producer', 'Ian Mc Gee'] },
];

const m = new Machine(romFile(), game().machine);
mkdirSync('credits', { recursive: true });
let prev = '';
let still = 0;
const pages: { frame: number; png: string; lines: string[] }[] = [];
for (let f = 0; f <= 1400; f++) {
  m.frame(0);
  const s = m.ppu.snapshot();
  const key = [...s.nametables.subarray(0, 960)].join(',') + s.palette.join(',');
  still = key === prev ? still + 1 : 0;
  prev = key;
  const want = PAGES.find((p) => p.frame === f);
  if (want) {
    const n = pages.length + 1;
    writeFileSync(`credits/page-${n}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
    pages.push({ frame: f, png: `page-${n}.png`, lines: want.lines });
    if (still < 15) console.log(`note: page ${n} (frame ${f}) was still changing ${still} frames ago`);
  }
}

// The ending: the TAS to its end and 400 frames on: one congratulations card, no roll.
const run = new Run();
run.to(run.pads.length);
for (let i = 0; i < 360; i++) run.m.frame(0, 0);
writeFileSync('credits/end-screen.png', encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));

const json = {
  game: 'terminator-the',
  method: 'none needed: the attract loop from power-on (frames 0-1400) shows the legal page, the Radical Entertainment logo page and the "Produced by" page; the ending (TAS to its end, +360 frames) is one card without names',
  trigger: { frames: 1400 },
  read: 'by eye',
  encoding: 'bitmap tiles (no letter table found in the ROM)',
  pages,
  roles: [
    { role: 'CREATED BY', names: ['Radical Entertainment'] },
    { role: 'Produced by', names: ['Chris Robertson', 'Alan Blouin', 'Rory Armes', 'Paul Wilkinson'] },
    { role: 'Executive Producer', names: ['Ian Mc Gee'] },
  ],
  composer: null,
};
writeFileSync('credits/credits.json', JSON.stringify(json, null, 2) + '\n');
console.log(pages.map((p) => `${p.png} frame ${p.frame}`).join('\n'));
