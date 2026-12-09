/**
 * The ending's credit pages, from the end of the TAS (step 4 of game-kit/credits/PROMPT.md) — the movie
 * ends 72 frames into the ending (area 1 at 37 570), and the game just goes on: the credits are a loop of six
 * pages with the heroes' sprites, ~300 frames a page.
 *
 * The pages are lists of records `[length, text pointer lo, hi, PPU address lo, hi]` ended by a zero length
 * (PRG bank 9 at $A000: the page lists at $B63F, $B659, $B664, $B683, $B69D, $B6AD, pointed from $B633; the
 * routine at $B60D draws list $14). The text is plain ASCII, no separators (the length belongs to the record);
 * the tile of a capital is its ASCII code + $91 (A = $D2), a space is tile 0. Each page is photographed when every line of its list is on
 * the nametable where the record puts it; every line is read from the ROM and checked against the screen.
 *   node --experimental-strip-types --no-warnings credits.ts
 * → credits/credits.json and credits/page-<n>.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from './libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from './libs/nes/src/ppu.ts';
import { Run } from './libs/kit/src/run.ts';
import { romFile } from './libs/kit/src/rom.ts';

const OUT = 'credits';
const TAS_NEAR_END = 37560; // 10 frames before the ending's first area
const prg = romFile().subarray(16);
/** PRG bank 9 as $A000-$BFFF sees it. */
const bank9 = (a: number) => prg[0x12000 + a - 0xa000];
const w9 = (a: number) => bank9(a) | (bank9(a + 1) << 8);
const fixed = (a: number) => prg[0x3e000 + a - 0xe000]; // the fixed bank at $E000

/** Page k's records: the text read from the cartridge and the nametable cell it starts at. */
function pageRecords(k: number) {
  const out: { text: string; index: number }[] = [];
  for (let p = w9(0xb633 + 2 * k); bank9(p) !== 0; p += 5) {
    const len = bank9(p);
    const ptr = w9(p + 1);
    const ppu = w9(p + 3);
    let text = '';
    for (let i = 0; i < len; i++) text += String.fromCharCode(fixed(ptr + i));
    out.push({ text, index: ppu & 0xfff });
  }
  return out;
}
const PAGES = [0, 1, 2, 3, 4, 5].map(pageRecords);
/** The tile of a character: space is tile 0, a capital letter its ASCII code + $91 (A = $D2); null: a sign, not checked. */
const tileOf = (c: string) => (c === ' ' ? 0 : c >= 'A' && c <= 'Z' ? c.charCodeAt(0) + 0x91 : null);

const run = new Run();
const m = run.m;
run.to(TAS_NEAR_END);
mkdirSync(OUT, { recursive: true });
const pages: { frame: number; png: string; lines: string[] }[] = [];
const done = new Set<number>();
const wholeAt = new Map<number, number>(); // page → extra frame its text was whole on the nametable
const SHOT_AFTER = 90; // the page fades in from black: photographed once it is up
let extra = 0;
for (; extra < 6000 && done.size < PAGES.length; extra++) {
  m.frame(0);
  PAGES.forEach((rec, k) => {
    if (done.has(k)) return;
    if (!wholeAt.has(k)) {
      if (extra % 3) return;
      const nt = m.ppu.snapshot().nametables;
      if (rec.every((r) => [...r.text].every((c, i) => tileOf(c) === null || nt[r.index + i] === tileOf(c)))) wholeAt.set(k, extra);
      return;
    }
    if (extra < wholeAt.get(k)! + SHOT_AFTER) return;
    done.add(k);
    const png = `page-${pages.length + 1}.png`;
    writeFileSync(`${OUT}/${png}`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
    pages.push({ frame: run.frame, png, lines: rec.map((r) => r.text.trim()) });
  });
}

/** Roles: a heading ends in "BY" (or is "EXECUTIVE PRODUCERS"), the lines under it are its names. */
const roles: { role: string; names: string[] }[] = [];
for (const p of pages)
  for (const l of p.lines) {
    // "SOUND FX AND / ARRANGEMENTS BY" is one role in two lines: tested before " BY$", which it also ends in.
    if (l === 'ARRANGEMENTS BY') roles.at(-1)!.role += ' ' + l;
    else if (/ BY$|PRODUCERS$/.test(l) || l === 'SOUND FX AND') roles.push({ role: l, names: [] });
    else roles.at(-1)?.names.push(l);
  }
const composer = roles.filter((r) => /^MUSIC/.test(r.role)).flatMap((r) => r.names);
writeFileSync(
  `${OUT}/credits.json`,
  JSON.stringify(
    {
      game: 'defenders-of-dynatron-city',
      method: `end of the TAS: run to movie frame ${TAS_NEAR_END}, then ${extra} frames without input — the ending's credit loop (6 pages) comes by itself`,
      trigger: { tasFrame: TAS_NEAR_END, frames: extra },
      read: 'nametable',
      encoding: 'ASCII in the ROM; tile = ASCII + $91 for capitals (A = $D2), 0 for a space; page lists of [len, ptr lo, hi, PPU lo, hi] at $B63F… (PRG bank 9), text in the fixed bank at $E659-$E783',
      pages,
      roles,
      composer: composer.length ? composer : null,
    },
    null,
    2,
  ) + '\n',
);
console.log(`${pages.length} pages after ${extra} extra frames`);
for (const p of pages) console.log(`-- ${p.png} (frame ${p.frame})\n  ${p.lines.join('\n  ')}`);
console.log('composer:', composer);
