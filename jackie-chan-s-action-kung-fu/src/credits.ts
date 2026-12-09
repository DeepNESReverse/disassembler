/**
 * The ending and the credits of Jackie Chan's Action Kung Fu, from the end of the TAS — no poke.
 *
 * DreamYao's TAS 4632M ends on the last hit (59 427 frames); the game plays on by itself (STATUS: the sky's
 * last turn, the fall to the shore, the cherry garden at +385, then at about +3 350 the credits, game mode 7,
 * area $22: a scene of each stage with two lines of text at the bottom — a role and a name — fading in and
 * out, then "PRESENTED BY HUDSON" and the title again). So the run to movie frame 59 427 (the nearest kept
 * state of runs/states + play-on, state-cache.ts runNear) is followed by ~7 700 frames with no button pressed.
 *
 * The text is ASCII in the cartridge (PRG, e.g. "GAME DESIGN" at file 0x1F23, each item `27 26 len text` /
 * `27 6C len text`, $FF ends a scene's list) and the font's tile is the ASCII byte: the role is on row 25 and
 * the name on row 27 of nametable 1 (page 3 mirrors it); the closing "PRESENTED BY HUDSON" is row 13 of nametable 0. A page is one stand of that pair; the frame kept is
 * the brightest one while the pair is whole (the scene fades in and out).
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/page-<n>.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { romFile } from './rom.ts';
import { runNear } from './state-cache.ts';

const OUT = 'credits';
const TAS_END = 59427;
const ROLE_ROW = 25;
const NAME_ROW = 27;

const rom = romFile();
const romText = Array.from(rom).map((b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '\u0001')).join('');

const run = runNear(TAS_END);
const m = run.m;
mkdirSync(OUT, { recursive: true });
const row = (nt: Uint8Array, r: number, page = 1) => {
  let s = '';
  for (let c = 0; c < 32; c++) {
    const t = nt[page * 1024 + r * 32 + c];
    s += t >= 0x20 && t < 0x7f ? String.fromCharCode(t) : t === 0 ? ' ' : '\u0001';
  }
  return s.includes('\u0001') ? '' : s.trim();
};

const pages: { frame: number; png: string; lines: string[] }[] = [];
let key = '';
let stand = 0;
let held: { frame: number; png: Uint8Array; lit: number } | null = null;
let heldLines: string[] = [];
let after = 0;
const flush = () => {
  if (held && stand >= 30 && heldLines.length) {
    const png = `page-${pages.length + 1}.png`;
    writeFileSync(`${OUT}/${png}`, encodePng(held.png, WIDTH, HEIGHT, 1));
    pages.push({ frame: held.frame, png, lines: heldLines });
  }
  held = null;
};
for (let i = 1; i <= 10200; i++) {
  m.frame(0, 0);
  const nt = m.ppu.snapshot().nametables;
  const lines = [row(nt, ROLE_ROW), row(nt, NAME_ROW), row(nt, 13, 0)].filter((l) => l.length > 2 && /^[A-Z ]+$/.test(l) && romText.includes(l));
  const k = lines.join('|');
  if (k !== key) {
    flush();
    key = k;
    stand = 0;
    heldLines = lines;
  }
  stand++;
  if (lines.length) {
    const px = m.ppu.pixels;
    let lit = 0;
    for (let q = 0; q < px.length; q++) lit += px[q];
    if (!held || lit >= held.lit) held = { frame: TAS_END + i, png: px.slice(), lit };
    if (lines.some((l) => l.startsWith('PRESENTED BY')) && ++after > 500) break;
  }
}
flush();

/** Roles: the role line, then its name (two lines on a page; the last page has one: "PRESENTED BY HUDSON"). */
const roles: { role: string; names: string[] }[] = [];
for (const p of pages) {
  if (p.lines.length === 2) {
    const r = roles.find((x) => x.role === p.lines[0]) ?? (roles.push({ role: p.lines[0], names: [] }), roles[roles.length - 1]);
    r.names.push(p.lines[1]);
  } else roles.push({ role: p.lines[0], names: [] });
}
const composer = roles.filter((r) => /MUSIC|COMPOS/.test(r.role)).flatMap((r) => r.names);
const json = {
  game: "jackie-chan-s-action-kung-fu",
  method: 'end of the TAS: run to movie frame 59427 (state-cache runNear) and press nothing; the game plays the ending and the credits by itself',
  trigger: { tasFrame: TAS_END, frames: pages[pages.length - 1].frame - TAS_END, note: 'no pokes, no buttons after the movie' },
  read: 'nametable',
  encoding: 'ASCII tiles; role on row 25, name on row 27 of nametable 1; the list in PRG as `27 26 len text` / `27 6C len text`',
  pages,
  roles,
  composer: composer.length ? composer : null,
};
writeFileSync(`${OUT}/credits.json`, JSON.stringify(json, null, 2) + '\n');
for (const p of pages) console.log(`-- ${p.png} (frame ${p.frame}) ${p.lines.join(' / ')}`);
console.log('composer:', json.composer);
