/**
 * The staff roll, started from the title with one poke — no TAS, no play (game-kit/credits/PROMPT.md).
 *
 * The main thread's mode dispatch at $EDF2 (fixed bank) tests $34 bit 1 (→ $EE07) and $35 bit 0
 * (→ $EE17 `JSR $F1A8`, the ending). The ending is a list of scenes counted in $FC; scene 7 calls the
 * staff roll at $F253 (`JSR $ADC0`, PRG bank 13 at $A000). $ADC0 draws four pages from the list of
 * page pointers at $B11F: each page a list of (PPU address, text pointer) pairs ended by `00 00`,
 * each text $FF-ended, letters $D0-$E9 = A-Z, $F6 '.', $00 a space. A page fades in, holds 150
 * frames and fades out; the frame is taken when the hold ends ($AE15).
 *
 * So: power on, press Start on the title, and the first time the main thread reaches $EDF2, set
 * $35 bit 0. The ending runs by itself from there.
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/page-<n>.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Machine } from './machine.ts';
import { romFile } from './rom.ts';

const OUT = 'credits';
const DISPATCH = 0xedf2;
const HOLD_END = 0xae15; // the page has been on screen 150 frames; the fade-out starts
const STAFF = 0xadc0;

const m = new Machine(romFile());
let frame = 0;
let poked = -1;
let staffAt = -1;
const holds: number[] = [];
m.hooks.exec = (pc) => {
  if (pc === DISPATCH && poked < 0 && frame > 200) {
    m.ram[0x35] |= 0x01;
    poked = frame;
  }
  if (pc === STAFF && staffAt < 0) staffAt = frame;
  if (pc === HOLD_END) holds.push(frame);
};

/** The staff font: $D0-$E9 A-Z, $F6 '.', $FD '<', $FE '>', $00 a space. */
const ch = (t: number) =>
  t >= 0xd0 && t <= 0xe9 ? String.fromCharCode(0x41 + t - 0xd0) : ({ 0xf6: '.', 0xfd: '<', 0xfe: '>', 0: ' ' } as Record<number, string>)[t] ?? '?';

/** PRG bank 13 as $A000-$BFFF sees it. */
const prg = romFile().subarray(16);
const at = (a: number) => prg[0x1a000 + a - 0xa000];
const word = (a: number) => at(a) | (at(a + 1) << 8);

/** Page n's lines straight from the cartridge's list: where each goes on the screen and its bytes. */
function pageItems(n: number) {
  const items: { row: number; col: number; bytes: number[]; text: string }[] = [];
  for (let p = word(0xb11f + 2 * n); at(p + 1) !== 0; p += 4) {
    const ppu = word(p);
    const bytes: number[] = [];
    for (let t = word(p + 2); at(t) !== 0xff; t++) bytes.push(at(t));
    const text = bytes.map(ch).join('').trim();
    if (text) items.push({ row: ((ppu - 0x2000) >> 5) & 31, col: ppu & 31, bytes, text });
  }
  return items;
}

mkdirSync(OUT, { recursive: true });
const pages: { frame: number; png: string; lines: string[] }[] = [];
// Start on the title now and then (a pad in the standard order: Start = $08).
for (; frame < 12000 && holds.length < 4; frame++) {
  const start = poked < 0 && frame > 200 && frame % 120 === 60 ? 0x08 : 0;
  const before = holds.length;
  m.frame(start, 0);
  if (holds.length > before) {
    const n = holds.length;
    const png = `page-${n}.png`;
    writeFileSync(`${OUT}/${png}`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
    const nt = m.ppu.snapshot().nametables;
    const items = pageItems(n - 1);
    // Every line of the list is on the screen where the list puts it: the page read is the page shown.
    for (const it of items)
      it.bytes.forEach((b, i) => {
        if (nt[it.row * 32 + it.col + i] !== b) throw new Error(`page ${n}: "${it.text}" not on screen at ${it.row},${it.col + i}`);
      });
    pages.push({ frame, png, lines: items.map((i) => i.text) });
  }
}

/** Roles: a heading in angle brackets (one or two lines), and the lines under it its names. */
const roles: { role: string; names: string[] }[] = [];
for (const p of pages) {
  let cur: { role: string; names: string[]; open: boolean } | null = null;
  for (const l of p.lines) {
    if (l.startsWith('<')) roles.push((cur = { role: '', names: [], open: true }));
    if (cur?.open) {
      cur.role = `${cur.role} ${l.replace(/[<>]/g, '')}`.trim();
      if (l.endsWith('>')) cur.open = false;
    } else if (cur) cur.names.push(l);
  }
}
for (const r of roles) delete (r as { open?: boolean }).open;
const composer = roles.filter((r) => /MUSIC|COMPOS/.test(r.role)).flatMap((r) => r.names);
const json = {
  game: 'double-dragon-2',
  method: 'poke at the mode dispatch: $35 |= 1 when the main thread first reaches $EDF2 after the title',
  trigger: { pokes: [{ address: '$35', or: '$01', at: 'exec $EDF2' }], frames: frame, pokedOnFrame: poked, staffOnFrame: staffAt },
  read: 'nametable',
  encoding: 'A=$D0 (A..Z consecutive), "."=$F6, "<"=$FD, ">"=$FE, space=$00; text $FF-ended; pages listed at $B11F (PRG bank 13 at $A000)',
  pages,
  roles,
  composer: composer.length ? composer : null,
};
writeFileSync(`${OUT}/credits.json`, JSON.stringify(json, null, 2) + '\n');
console.log(`poked on ${poked}, staff from ${staffAt}, ${pages.length} pages, frames ${frame}`);
for (const p of pages) console.log(`-- ${p.png} (frame ${p.frame})\n  ${p.lines.join('\n  ')}`);
console.log('composer:', json.composer);
