/**
 * The ending and the staff roll of Bad Dudes, from the end of the TAS — no poke.
 *
 * Kirkq's TAS (48 401 frames) ends in the last fight; the game plays on by itself: the helicopter, the
 * President at his desk ("HEY DUDES. THANKS FOR RESCUING ME …"), then the roll over the White House — a block
 * of names at a time, written into rows 6-8 of nametable 1 (columns of that row are 32 tiles: spaces, the
 * names), and the screen's scroll shows that page a while. So the run to movie frame 48 401 (kept on disk by
 * state-cache.ts) is followed by ~9 000 frames with no button pressed.
 *
 * The text is in the cartridge, PRG file 0x0D2F0…0x0D5C0: rows of 32 tiles, A-Z = $0B-$24, '.' = $29,
 * space $D0 (the roll's own blank; $00 is the picture's). A block is one stand of nametable 1's text rows;
 * a page is the last frame of that stand on which every text row is on the screen (lineX/lineY say where the
 * plane is seen). Every row read is looked up in the cartridge's rows.
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/page-<n>.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { romFile } from './rom.ts';
import { runAt } from './state-cache.ts';

const OUT = 'credits';
const TAS_END = 48401;
const tileChar = (t: number) => (t === 0xd0 || t === 0 ? ' ' : t >= 0x0b && t <= 0x24 ? String.fromCharCode(0x41 + t - 0x0b) : t === 0x29 ? '.' : t === 0x2a ? ',' : '\u0000');

// The cartridge's text: the runs of letters / dots / single spaces in the list (2+ blanks separate runs).
const rom = romFile();
const cart = new Set<string>();
{
  let all = '';
  for (let i = 0x0d2f0; i < 0x0d5c0; i++) all += tileChar(rom[i]) === '\u0000' ? '\u0001' : tileChar(rom[i]);
  for (const run of all.split(/ {2,}|\u0001+/)) if (run.trim().length > 1) cart.add(run.trim());
}

const run = runAt(TAS_END);
const m = run.m;
mkdirSync(OUT, { recursive: true });

/** The text rows of nametable 1 and whether each is whole on the screen (page 1's columns lie at plane x 256-511). */
function textRows() {
  const nt = m.ppu.snapshot().nametables;
  const rows: { r: number; text: string; shown: boolean }[] = [];
  for (let r = 0; r < 30; r++) {
    let s = '';
    for (let c = 0; c < 32; c++) s += tileChar(nt[1024 + r * 32 + c]);
    if (s.includes('\u0000')) continue;
    const runs = s.split(/ {2,}/).map((x) => x.trim()).filter((x) => x.length > 1);
    if (!runs.length || !runs.every((x) => cart.has(x))) continue; // other scenes' tiles read as letters too
    const first = s.search(/\S/);
    const last = s.length - 1 - [...s].reverse().join('').search(/\S/);
    const x0 = 256 + first * 8;
    const w = (last - first + 1) * 8;
    let shown = false;
    for (let l = 0; l < 232 && !shown; l++) {
      const py = m.lineY[l];
      if (py !== r * 8 && py !== 240 + r * 8) continue;
      const dx = (x0 - m.lineX[l] + 512) % 512;
      shown = dx + w <= 256;
    }
    rows.push({ r, text: runs.join(' | '), shown });
  }
  return rows;
}

const pages: { frame: number; png: string; lines: string[] }[] = [];
let sig = '';
let run_ = 0;
let held: { frame: number; png: Uint8Array; lines: string[] } | null = null;
let end = 0;
const flush = () => {
  if (held && run_ >= 40 && pages[pages.length - 1]?.lines.join('|') !== held.lines.join('|')) {
    const png = `page-${pages.length + 1}.png`;
    writeFileSync(`${OUT}/${png}`, encodePng(held.png, WIDTH, HEIGHT, 1));
    pages.push({ frame: held.frame, png, lines: held.lines });
  }
  held = null;
};
for (let i = 1; i <= 14000; i++) {
  run.m.frame(0, 0);
  const rows = textRows();
  const s = JSON.stringify(rows.map((r) => r.text));
  if (s !== sig) {
    flush();
    sig = s;
    run_ = 0;
  }
  run_++;
  if (rows.length && rows.every((r) => r.shown)) held = { frame: TAS_END + i, png: m.ppu.pixels.slice(), lines: rows.map((r) => r.text) };
  if (rows.some((r) => /THE END/.test(r.text))) end++;
  if (end > 400) break;
}
flush();

for (const p of pages) for (const l of p.lines) for (const x of l.split(' | ')) if (!cart.has(x)) throw new Error(`"${x}" on ${p.png} is not in the cartridge's list`);
/** Roles: a heading (one of the roll's own words), then the names under it up to the next heading (a role may come again). */
const HEADINGS = new Set(['GRAPHICS', 'PROGRAMS', 'SOUNDS', 'PRODUCERS', 'PLANNER', 'SPECIAL THANKS']);
const roles: { role: string; names: string[] }[] = [];
let cur: { role: string; names: string[] } | null = null;
// A page's heading sits between its names (the names are above and below it), so a page's names go to its heading.
for (const p of pages) {
  const tokens = p.lines.flatMap((l) => l.split(' | '));
  const h = tokens.find((t) => HEADINGS.has(t));
  if (h) cur = roles.find((r) => r.role === h) ?? (roles.push({ role: h, names: [] }), roles[roles.length - 1]);
  for (const t of tokens) {
    if (HEADINGS.has(t)) continue;
    if (/^DATA EAST|^THE END$/.test(t)) cur = null;
    else if (cur) cur.names.push(t);
  }
}
const composer = roles.filter((r) => /MUSIC|COMPOS/.test(r.role)).flatMap((r) => r.names);
const json = {
  game: 'bad-dudes',
  method: 'end of the TAS: run to movie frame 48401 (state-cache) and press nothing; the game plays the ending and the roll by itself',
  trigger: { tasFrame: TAS_END, frames: pages[pages.length - 1].frame - TAS_END, note: 'no pokes, no buttons after the movie' },
  read: 'nametable',
  encoding: 'A-Z = tile $0B-$24, "." $29, "," $2A, space $D0; PRG file 0x0D2F0: rows of 32 tiles; the roll writes a block into nametable 1 rows 6-8',
  pages,
  roles,
  composer: composer.length ? composer : null,
};
writeFileSync(`${OUT}/credits.json`, JSON.stringify(json, null, 2) + '\n');
for (const p of pages) console.log(`-- ${p.png} (frame ${p.frame})\n  ${p.lines.join('\n  ')}`);
console.log('roles', JSON.stringify(roles));
