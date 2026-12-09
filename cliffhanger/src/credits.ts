/**
 * The ending's credit pages, started from the title with one call — no play (game-kit/credits/PROMPT.md).
 *
 * The scene interpreter at $ECCC (fixed bank) takes A = a script number, ASL, and looks it up in the table of
 * word pointers at $EB58; a script is a list of screen ids ($FF-ended; id × 7 into the table of screen
 * records at $EB86: kind, ..., a text pointer in bytes 5-6, text = NUL-terminated ASCII lines, a lone " " is a
 * spacer, an empty line ends the page). Script 18 ($EC84) is the ending: $0C, $0B GAME COMPLETED, $02 THE END,
 * $21 the copyright, then the credit pages $1B, $1E, $1F, $20. Each page is drawn by `JSR $F0F9` at $ED2F
 * (back at $ED32) and waits on its own timer ($EE20 loop) — ~493 frames a page.
 *
 * So: power on, press Start on the title now and then, and the first time the main thread sits in the wait loop
 * at $EE20 (after frame 500) push the return address $EE1F, load A = 18 and move PC to $ECCC. The ending runs by
 * itself from there.
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/page-<n>.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Machine } from './machine.ts';
import { romFile } from './rom.ts';

const OUT = 'credits';
const SCRIPT = 18;
const IDS = [0x21, 0x1b, 0x1e, 0x1f, 0x20]; // the copyright screen and the four credit pages
const SHOT_AFTER = 40; // frames after the page's text is drawn ($ED32)

const prg = romFile().subarray(16);
const FIXED = 0x1e000; // $E000 in the file (past the header)
const cpu = (a: number) => FIXED + a - 0xe000;
/** A screen record's text, line by line, as the cartridge has it. */
function pageLines(id: number): string[] {
  const rec = cpu(0xeb86) + 7 * id;
  let p = cpu(prg[rec + 5] | (prg[rec + 6] << 8));
  const lines: string[] = [];
  for (;;) {
    let s = '';
    while (prg[p] !== 0) s += String.fromCharCode(prg[p++]);
    p++;
    if (s === '') break;
    lines.push(s);
  }
  return lines;
}

const m = new Machine(romFile());
let frame = 0;
let poked = -1;
const drawn: number[] = [];
m.hooks.exec = (pc) => {
  if (pc === 0xee20 && poked < 0 && frame > 500) {
    m.ram[0x1ff] = 0xee;
    m.ram[0x1fe] = 0x1f;
    m.cpu.s = 0xfd;
    m.cpu.a = SCRIPT;
    m.cpu.pc = 0xeccc;
    poked = frame;
  }
  if (pc === 0xed32 && poked >= 0) drawn.push(frame);
};

/** The screen's tile rows as text (tile = ASCII − $20). */
const screenRows = () => {
  const nt = m.ppu.snapshot().nametables;
  const rows: string[] = [];
  for (let r = 0; r < 30; r++) {
    let s = '';
    for (let c = 0; c < 32; c++) s += String.fromCharCode(nt[r * 32 + c] + 0x20);
    rows.push(s.trim());
  }
  return rows;
};

mkdirSync(OUT, { recursive: true });
const ENDING = [0x0c, 0x0b, 0x02, ...IDS]; // the ids the script walks, in order
const pages: { frame: number; png: string; id: number; lines: string[] }[] = [];
let shotFor = -1;
for (; frame < 8000 && pages.length < IDS.length; frame++) {
  m.frame(poked < 0 && frame >= 200 && frame % 60 < 4 ? 0x08 : 0);
  if (poked < 0) continue;
  const k = drawn.length - 1; // the screen last drawn
  if (k >= 0 && k !== shotFor && frame === drawn[k] + SHOT_AFTER) {
    shotFor = k;
    const id = ENDING[k];
    if (!IDS.includes(id)) continue;
    const lines = pageLines(id).filter((l) => l.trim() !== '');
    const rows = screenRows();
    for (const l of lines) if (!rows.includes(l.trim())) throw new Error(`id ${id}: "${l}" not on the screen (${JSON.stringify(rows.filter(Boolean))})`);
    const png = `page-${pages.length + 1}.png`;
    writeFileSync(`${OUT}/${png}`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
    pages.push({ frame, png, id, lines });
  }
}

/** Roles: a heading in capitals ("EXECUTIVE PRODUCER", "MUSIC BY"), the mixed-case lines under it its names;
 * "FOR <company>" lines name the group the roles below belong to (TESTERS stands under SONY IMAGESOFT's page). */
const roles: { group?: string; role: string; names: string[] }[] = [];
let group: string | undefined;
for (const p of pages) {
  if (p.id === 0x21) continue; // the copyright screen
  for (const l of p.lines) {
    if (l === 'CREDITS') continue;
    if (l.startsWith('FOR ')) group = l;
    else if (l === 'PUBLISHING COMPANY') group += ' ' + l; // second line of "FOR SONY ELECTRONIC"
    else if (l === l.toUpperCase()) roles.push({ ...(group ? { group } : {}), role: l, names: [] });
    // Names straight under a "FOR <company>" line with no role of their own (Sony Electronic Publishing's
    // four) are that company's, not the role above them.
    else if (roles.at(-1)?.group !== group) roles.push({ group, role: '', names: [l] });
    else roles.at(-1)?.names.push(l);
  }
}
const composer = roles.filter((r) => /MUSIC/.test(r.role)).flatMap((r) => r.names);
const json = {
  game: 'cliffhanger',
  method: 'call at the main wait loop: A = 18, PC = $ECCC with return $EE1F, at the first $EE20 after frame 500 — the ending script runs the credit pages',
  trigger: { call: { pc: '$ECCC', a: SCRIPT, stack: '$EE1F', at: 'exec $EE20, frame > 500' }, frames: frame, pokedOnFrame: poked },
  read: 'nametable',
  encoding: 'ASCII, tile = ASCII - $20; lines NUL-terminated in the fixed bank ($FCE7, $FD85, $FE25, $FEDB, $FF3F); screen records at $EB86 (7 bytes, text pointer in bytes 5-6)',
  pages: pages.map(({ frame: f, png, lines }) => ({ frame: f, png, lines })),
  roles,
  composer: composer.length ? composer : null,
};
writeFileSync(`${OUT}/credits.json`, JSON.stringify(json, null, 2) + '\n');
console.log(`poked on ${poked}, ${pages.length} pages, frames ${frame}`);
for (const p of pages) console.log(`-- ${p.png} (frame ${p.frame}, id ${p.id})\n  ${p.lines.join('\n  ')}`);
console.log('composer:', json.composer);
