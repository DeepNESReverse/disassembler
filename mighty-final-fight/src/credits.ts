/**
 * The staff roll of Mighty Final Fight — no poke is needed: Xipo's TAS (STATUS §1) ends on the last
 * blow, and the game plays on by itself into the ending (a talk, "END", then the staff roll), so the run
 * to movie frame 29 217 (kept on disk by state-cache.ts) is followed by ~2 600 more frames with no
 * button pressed. The roll is typed on a blue screen a page at a time: each page's letters appear one
 * by one, hold, and the screen is cleared. The text is the cartridge's own, in PRG bank 9 around
 * $A7F5 (file 0x127F5…): letters $10-$29 = A-Z, $2B '.', $00 a space, $FE ends a line, $FF a page.
 * The font tile is the same byte, so the page is read from the nametable; the frame is taken on the
 * last frame before the page is cleared (the text tile count falls), and every line read is also
 * required to be in the cartridge's text.
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/page-<n>.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { romFile } from './rom.ts';
import { runAt } from './state-cache.ts';

const OUT = 'credits';
const TAS_END = 29217;
const ch = (t: number) => (t >= 0x10 && t <= 0x29 ? String.fromCharCode(0x41 + t - 0x10) : t === 0x2b ? '.' : t === 0 ? ' ' : '?');
const isText = (t: number) => (t >= 0x10 && t <= 0x29) || t === 0x2b;

// The cartridge's own text, to check every screen line against.
const rom = romFile();
const cart = Array.from(rom.subarray(0x127f0, 0x129b0)).map(ch).join('').split(/\?+/).map((s) => s.trim()).filter(Boolean);
const cartText = cart.join('\n');

const run = runAt(TAS_END);
mkdirSync(OUT, { recursive: true });
type Page = { frame: number; png: string; lines: string[] };
const pages: Page[] = [];
let prev = { n: 0, rows: [] as string[], png: null as Uint8Array | null, frame: 0 };
const grab = () => {
  const nt = run.m.ppu.snapshot().nametables;
  let n = 0;
  const rows: string[] = [];
  for (let r = 0; r < 30; r++) {
    let s = '';
    let any = false;
    for (let c = 0; c < 32; c++) {
      const t = nt[r * 32 + c];
      if (isText(t)) { n++; any = true; }
      s += isText(t) ? ch(t) : ' ';
    }
    if (any) rows.push(s.trim());
  }
  return { n, rows };
};
const emit = () => {
  if (!prev.n || !prev.png) return;
  const png = `page-${pages.length + 1}.png`;
  writeFileSync(`${OUT}/${png}`, encodePng(prev.png, WIDTH, HEIGHT, 1));
  for (const l of prev.rows) if (!cartText.includes(l.replace(/ +/g, ' ')) && !cart.some((c) => c.replace(/ +/g, ' ').includes(l.replace(/ +/g, ' ')))) throw new Error(`line "${l}" is not in the cartridge's text`);
  pages.push({ frame: prev.frame, png, lines: prev.rows });
};
let end = 0;
let started = false;
for (let i = 1; i <= 9000; i++) {
  run.m.frame(0, 0);
  let g = grab();
  if (!started) { if (g.rows.some((r) => r.startsWith('S T A'))) started = true; else g = { n: 0, rows: [] }; }
  if (g.n < prev.n) { emit(); prev = { n: 0, rows: [], png: null, frame: 0 }; }
  if (g.n >= prev.n && g.n > 0) prev = { n: g.n, rows: g.rows, png: run.m.ppu.pixels.slice(), frame: TAS_END + i };
  if (g.n === 0) prev = { n: 0, rows: [], png: null, frame: 0 };
  if (g.rows.some((r) => r.includes('PRESENTED BY CAPCOM'))) end++;
  if (end > 300) break;
}
emit();

// Roles: a heading line (the roll's own words) and the names under it up to the next heading.
const HEADINGS = ['PLANNER', 'PROGRAMMER', 'OBJECT DESIGNER', 'SCROLL DESIGNER', 'SOUND COMPOSE', 'SPECIAL THANKS'];
const roles: { role: string; names: string[] }[] = [];
let closed = false;
for (const p of pages)
  for (const l of p.lines) {
    if (l === 'THANK YOU') closed = true;
    if (HEADINGS.includes(l)) roles.push({ role: l, names: [] });
    else if (roles.length && l !== 'S T A F F' && !closed) roles[roles.length - 1].names.push(l);
  }
const composer = roles.filter((r) => /COMPOS|MUSIC|SOUND/.test(r.role)).flatMap((r) => r.names);
const json = {
  game: 'mighty-final-fight',
  method: "end of the TAS: run to movie frame 29217 (state-cache) and press nothing; the game plays the ending by itself",
  trigger: { tasFrame: TAS_END, frames: 6000, note: 'no pokes, no buttons after the movie' },
  read: 'nametable',
  encoding: 'A=$10 (A..Z consecutive), "."=$2B, space=$00; lines end $FE, pages $FF; PRG bank 9 near file 0x127F5; the screen tile is the same byte',
  pages,
  roles,
  composer: composer.length ? composer : null,
};
writeFileSync(`${OUT}/credits.json`, JSON.stringify(json, null, 2) + '\n');
for (const p of pages) console.log(`-- ${p.png} (frame ${p.frame})\n  ${p.lines.join('\n  ')}`);
