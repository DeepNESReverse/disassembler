/**
 * The staff page of Fist of the North Star, from a stage in play with one poke — no TAS to the end (the
 * run's 8th stage is not finished in the movie, STATUS §4).
 *
 * The main loop (fixed bank, $C15B-$C1C2) ends a stage when `$6B` bit 6 is set: `$C19A` … `INC $EE`
 * (the stage number), then `$EE` is compared with 7 (or 8 when `$FF` is 0) — equal means the last stage was
 * cleared and `$C1EB` starts the ending (`JSR $CF75` … `$B9C8` …), whose first picture is this page: the
 * staff names in a column beside Kenshiro's face, no other page.
 *
 * So: play the movie to frame 1000 (stage 1, the kit's cached state), and the first time the main loop reaches
 * `BIT $6B` at `$C196`, set `$6B |= $40` and `$EE` to the last stage's number minus one (7 when `$FF` is 0, else 6).
 * The page is whole 20 frames later.
 *   node --experimental-strip-types --no-warnings credits.ts
 * → credits/credits.json and credits/page-1.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from './libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from './libs/nes/src/ppu.ts';
import { Run } from './libs/kit/src/run.ts';

const OUT = 'credits';
const FROM = 1000;
const BIT_6B = 0xc196;

const run = new Run();
run.to(FROM);
const m = run.m;
let frame = 0;
let poked = -1;
m.hooks.exec = (pc) => {
  if (pc === BIT_6B && poked < 0) {
    m.ram[0x6b] |= 0x40;
    m.ram[0xee] = m.ram[0xff] ? 6 : 7;
    poked = frame;
  }
};
/** The font: A-Z = tile $0B-$24, space $00, '-' $28. Other tiles (the portrait's) read as '\u0000'. */
const ch = (t: number) => (t >= 0x0b && t <= 0x24 ? String.fromCharCode(0x41 + t - 0x0b) : t === 0 ? ' ' : t === 0x28 ? '-' : '\u0000');
const rows = () => {
  const nt = m.ppu.snapshot().nametables;
  const out: string[] = [];
  for (let r = 0; r < 30; r++) {
    // The text is the leading run of letters of the row (the portrait's tiles follow on some rows).
    let s = '';
    for (let c = 0; c < 32; c++) {
      const x = ch(nt[r * 32 + c]);
      if (x === '\u0000') break;
      s += x;
    }
    if (/[A-Z]{3}/.test(s)) out.push(s.replace(/ +/g, ' ').trim());
  }
  return out;
};

mkdirSync(OUT, { recursive: true });
let best: { frame: number; png: Uint8Array; lit: number; lines: string[] } | null = null;
for (frame = 0; frame < 900; frame++) {
  m.frame(0, 0);
  if (poked < 0 || frame - poked < 20) continue;
  const lines = rows().filter((l) => !/^(POWER|BOMB|KEN|ENEMY)$/.test(l));
  if (lines.length < 12 || (best && lines.length < best.lines.length)) continue;
  const px = m.ppu.pixels;
  let lit = 0;
  for (let q = 0; q < px.length; q++) lit += px[q];
  if (!best || lines.length > best.lines.length || lit > best.lit) best = { frame: FROM + frame, png: px.slice(), lit, lines };
}
if (!best) throw new Error('the staff page never came on the screen');
writeFileSync(`${OUT}/page-1.png`, encodePng(best.png, WIDTH, HEIGHT, 1));

/** Roles: the game's own headings; the lines under one are its names, up to the next heading. */
const HEADINGS = ['EXECUTIVE PRODUCER', 'PRODUCER', 'DIRECTER', 'GAME DESIGNER', 'CHARACTER DESIGNER', 'PROGRAMMER', 'GAME MUSIC'];
const roles: { role: string; names: string[] }[] = [];
for (const l of best.lines) {
  if (HEADINGS.includes(l)) roles.push({ role: l, names: [] });
  else if (roles.length) roles[roles.length - 1].names.push(l);
}
const composer = roles.filter((r) => /MUSIC|COMPOS/.test(r.role)).flatMap((r) => r.names);
const json = {
  game: 'fist-of-the-north-star',
  method: 'poke at the main loop: $6B |= $40 and $EE = last stage − 1 (7, or 6 when $FF != 0) when the loop first reaches $C196 in stage 1 (movie frame 1000)',
  trigger: { pokes: [{ address: '$6B', or: '$40', at: 'exec $C196' }, { address: '$EE', value: '$07 ($FF = 0) or $06', at: 'exec $C196' }], fromMovieFrame: FROM, pokedOnFrame: FROM + poked, pageOnFrame: best.frame },
  read: 'nametable',
  encoding: 'A-Z = tile $0B-$24, space $00, "-" $28; the page is rows 6-26 of nametable 0 (text beside a portrait of tiles $B0-$D8); PRG file 0x15532',
  pages: [{ frame: best.frame, png: 'page-1.png', lines: best.lines }],
  roles,
  composer: composer.length ? composer : null,
};
writeFileSync(`${OUT}/credits.json`, JSON.stringify(json, null, 2) + '\n');
console.log(`poked on ${FROM + poked}, page on ${best.frame}`);
console.log(best.lines.join('\n'));
console.log('roles', JSON.stringify(roles), 'composer', json.composer);
