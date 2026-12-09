/**
 * The ending's staff text, started from the level card with one poke — no play (game-kit/credits/PROMPT.md).
 *
 * The main thread ($E05D-$E294, fixed bank) runs the levels in a loop on $A8; after level 12 ($E27F
 * INC $A8 → 12) it calls the scene routine at $8000 (PRG bank 10, A = scene number, jump table at $8027)
 * with scene 8 (the bonus list), scene 4 (the ending: a one-line ticker over a picture, B10:$9164) and
 * scene 6. Scene 4 reads one ASCII string ($91B1, PRG $151B1, $00-padded with spaces, $FF-ended) into
 * nametable row 24 (tile = ASCII - $20) and scrolls it sideways until it is done ($91A1 waits on $0716).
 *
 * So: power on, take the path to the level card (src/path.ts), and the first time the main thread
 * reaches $E077 set $A8 = 11 and move PC to $E272 (the JSR $E636 before `LDY #$0A; JSR $C008` — the
 * bank-10 select — and scene 8) with the stack reset. The bonus screen, then the ticker, run by themselves.
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/page-<n>.png
 *
 * The ticker is a single 32-tile row, so a "page" is a window of it: each segment of the ROM string (split
 * on runs of 4+ spaces) is photographed while it is fully on the row; a segment longer than the row twice,
 * with its head and with its tail on the row. Every window is checked against the string read from the ROM.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Machine } from './machine.ts';
import { pathButtons } from './path.ts';
import { romFile } from './rom.ts';

const OUT = 'credits';
const TEXT = 0x151b1; // PRG offset of the ending string
const DONE = 0x91a6; // the ticker has finished (LDA #$02 after the $0716 wait)

const prg = romFile().subarray(16);
let str = '';
for (let o = TEXT; prg[o] !== 0xff; o++) str += String.fromCharCode(prg[o]);
// Segments: runs of 4+ spaces separate them.
const segs = str.split(/ {4,}/).map((s) => s.trim()).filter(Boolean);

const m = new Machine(romFile());
let frame = 0;
let poked = -1;
let doneAt = -1;
m.hooks.exec = (pc) => {
  if (pc === 0xe077 && poked < 0 && frame > 700) {
    m.ram[0xa8] = 11;
    m.cpu.pc = 0xe272;
    m.cpu.s = 0xff;
    poked = frame;
  }
  if (pc === DONE && doneAt < 0) doneAt = frame;
};

/** The 32 tiles of ticker row 24 as the screen shows them: the scroll's tile column onward across the two nametables. */
const rowText = () => {
  const nt = m.ppu.snapshot().nametables;
  const x0 = m.lineX[196] >> 3;
  let s = '';
  for (let c = 0; c < 32; c++) {
    const col = (x0 + c) & 63;
    const t = nt[(col >> 5) * 1024 + 24 * 32 + (col & 31)];
    s += t === 0 ? ' ' : String.fromCharCode(t + 0x20);
  }
  return s;
};

mkdirSync(OUT, { recursive: true });
const pages: { frame: number; png: string; lines: string[] }[] = [];
const done = new Set<string>(); // "segment index/part"
const shot = (seg: string, part: string, lines: string[]) => {
  const png = `page-${pages.length + 1}.png`;
  writeFileSync(`${OUT}/${png}`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
  pages.push({ frame, png, lines });
  done.add(seg + part);
};
let ticker = ''; // everything the row has shown, to check against the ROM string
for (; frame < 12000 && doneAt < 0; frame++) {
  m.frame(poked < 0 ? pathButtons(frame) : 0);
  if (poked < 0) continue;
  const row = rowText();
  segs.forEach((seg, i) => {
    const key = String(i);
    if (seg.length <= 30) {
      // fully on the row, and not clipped at the edges
      const at = row.indexOf(seg);
      if (!done.has(key + 'a') && at >= 1 && at + seg.length <= 30) shot(key, 'a', [seg]);
    } else {
      if (!done.has(key + 'h') && row.startsWith(seg.slice(0, 30)) ) shot(key, 'h', [seg]);
      else if (done.has(key + 'h') && !done.has(key + 't') && row.includes(seg.slice(-29)) && row.indexOf(seg.slice(-29)) + 29 <= 31) shot(key, 't', [seg]);
    }
  });
  ticker += row;
}
// Every segment of the ROM string was on the screen.
for (const [i, s] of segs.entries()) {
  const ok = s.length <= 30 ? done.has(i + 'a') : done.has(i + 'h') && done.has(i + 't');
  if (!ok) console.log(`segment ${i} not photographed: ${s}`);
}

/** Roles: the ROM string has ≥8 spaces between entries, and 3-4 between a role and its names. */
const roles: { role: string; names: string[] }[] = [];
for (const entry of str.split(/ {8,}/)) {
  const mm = /^(.*?) {3,}(.*)$/.exec(entry.trim());
  if (mm) roles.push({ role: mm[1].trim(), names: mm[2].split(/,\s*|\s+and\s+/).map((n) => n.trim()).filter(Boolean) });
}
const composer = roles.filter((r) => /MUSIC/.test(r.role)).flatMap((r) => r.names);
const json = {
  game: 'alien-3',
  method: 'poke at the level-card loop: $A8 = 11 and PC = $E272 at the first $E077 — the ending scenes (bonus, ticker) follow',
  trigger: { pokes: [{ address: '$A8', value: 11, at: 'exec $E077' }, { pc: '$E272', sp: '$FF' }], frames: frame, pokedOnFrame: poked, tickerDoneOnFrame: doneAt },
  read: 'nametable',
  encoding: 'ASCII ticker on nametable row 24 (tile = ASCII - $20); the whole string is at PRG $151B1 ($91B1 in bank 10), $FF-ended; segments separated by runs of spaces',
  pages,
  roles,
  composer: composer.length ? composer : null,
};
writeFileSync(`${OUT}/credits.json`, JSON.stringify(json, null, 2) + '\n');
console.log(`poked on ${poked}, ticker done on ${doneAt}, ${pages.length} pages, frames ${frame}`);
for (const p of pages) console.log(`-- ${p.png} (frame ${p.frame}) ${p.lines.join(' | ')}`);
console.log('composer:', json.composer);
