/**
 * The ending and the staff roll of Tiny Toon Adventures, started from the title with one poke — no TAS,
 * no play (game-kit/credits/PROMPT.md).
 *
 * The NMI's mode dispatch ($CD90, `$18`) runs mode 5 (in play) through the sub-state table at $D5C2
 * indexed by `$4C`; sub-state $10 (`$D825`: `LDA #$30; JSR $F8B9` — the bank — `JMP $A58E`) is the ending
 * module in PRG bank 1. It runs by a step counter `$05BA` through the table at $A594: the epilogue talk,
 * then step 7 ($A9E3) sets the roll's text pointer from $ABCB (= $ABCD) and step 9 ($AA47) scrolls it a
 * pixel every 4 frames, drawing a line of the text each time `$FC` crosses a tile row. The text is ASCII:
 * `$FE n` sets the colour (palette) of what follows, `$FD` ends a line, `$FF` the roll; the tile is
 * letter-$41+$0B, digits $30-$39 → 1-10, `*` ($2A) the copyright sign, space → tile 0.
 *
 * So: power on, press Start on the title, and the first time the NMI's mode 5 reaches the sub-state
 * dispatch at $D5BB, set `$4C = $10` and `$05BA = 0`. The roll starts about 2 300 frames later.
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/page-<n>.png (a frame each time a screenful of new lines has scrolled in)
 */
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Machine } from './machine.ts';
import { romFile } from './rom.ts';

const OUT = 'credits';
const SUBSTATE = 0xd5bb;
const TEXT = 0x2bdd; // file offset of $ABCD (PRG bank 1 at $A000: file = $2010 + addr - $A000)

/** The roll's text straight from the cartridge: lines with their colour index. */
const rom = romFile();
const cart: { colour: number; text: string }[] = [];
{
  let col = 0;
  let cur = '';
  for (let i = TEXT; rom[i] !== 0xff; i++) {
    const b = rom[i];
    if (b === 0xfe) col = rom[++i];
    else if (b === 0xfd) {
      if (cur.trim()) cart.push({ colour: col, text: cur.trim() });
      cur = '';
    } else cur += String.fromCharCode(b);
  }
  if (cur.trim()) cart.push({ colour: col, text: cur.trim() });
}

/** Tile → character, the inverse of the game's own conversion at $AB8A. */
const SYMBOL = new Map<number, string>([[0x00, ' '], [0x25, '.'], [0x26, ','], [0x29, "'"], [0x27, '!'], [0x28, '?'], [0x2c, '('], [0x2d, ')'], [0x2e, '^'], [0x2a, '*']]);
const tileChar = (t: number) => (t >= 0x0b && t <= 0x24 ? String.fromCharCode(0x41 + t - 0x0b) : t >= 1 && t <= 10 ? String.fromCharCode(0x30 + t - 1) : (SYMBOL.get(t) ?? `<${t.toString(16)}>`));

const cartLines = new Set(cart.map((c) => c.text.replace(/ +/g, ' ')));
const m = new Machine(rom);
let frame = 0;
let poked = -1;
m.hooks.exec = (pc) => {
  if (pc === SUBSTATE && m.ram[0x18] === 5 && poked < 0 && frame > 200) {
    m.ram[0x4c] = 0x10;
    m.ram[0x5ba] = 0;
    poked = frame;
  }
};

/** The rows whose letters are fully on the screen now (nametable 0, scrolled by `$FC`), top to bottom. */
function visibleLines() {
  const nt = m.ppu.snapshot().nametables;
  const fc = m.ram[0xfc];
  const rows: { y: number; text: string }[] = [];
  for (let r = 0; r < 30; r++) {
    const y = (r * 8 - fc + 240) % 240;
    if (y > 232) continue;
    let s = '';
    for (let c = 0; c < 32; c++) s += tileChar(nt[r * 32 + c]);
    if (s.includes('<')) continue; // a border or picture, not letters
    if (s.trim()) rows.push({ y, text: s.replace(/ +/g, ' ').trim() });
  }
  return rows.sort((a, b) => a.y - b.y).map((r) => r.text);
}

mkdirSync(OUT, { recursive: true });
const pages: { frame: number; png: string; lines: string[] }[] = [];
let scrolled = 0;
let lastFc = -1;
let sinceMove = 0;
let rollStarted = -1;
let lastNew = '';
const take = () => {
  const lines = visibleLines().filter((l) => cartLines.has(l)); // the closing THE END picture has tiles that read as letters
  if (!lines.length) return;
  const png = `page-${pages.length + 1}.png`;
  writeFileSync(`${OUT}/${png}`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
  pages.push({ frame, png, lines });
  scrolled = 0;
};
for (; frame < 14000; frame++) {
  m.frame(poked < 0 && frame > 200 && frame % 120 === 60 ? 0x08 : 0, 0);
  if (poked < 0) continue;
  // The roll is on when the screen shows the title line (the epilogue talk is not).
  const lines = rollStarted < 0 ? visibleLines() : [];
  if (rollStarted < 0 && lines.includes('TINY TOON ADVENTURES')) {
    rollStarted = frame;
    lastFc = m.ram[0xfc];
  }
  if (rollStarted < 0) continue;
  const fc = m.ram[0xfc];
  const step = (fc - lastFc + 240) % 240;
  lastFc = fc;
  scrolled += step;
  sinceMove = step ? 0 : sinceMove + 1;
  if (pages.length === 0 && frame - rollStarted === 6) take();
  else if (scrolled >= 200 || (sinceMove === 30 && scrolled > 0)) take(); // a screenful has scrolled in, or the roll stopped
  if (sinceMove > 900) break;
}
// Drop a first page the next one repeats (its lines are a subset), and a final page that repeats the one before.
// Drop a final page that repeats the one before.
if (pages.length > 1 && pages[0].lines.every((l) => pages[1].lines.includes(l))) pages.shift();
if (pages.length > 1 && pages[pages.length - 1].lines.join('|') === pages[pages.length - 2].lines.join('|')) pages.pop();

// Number the pictures 1.. in the order kept (a dropped page's picture goes).
rmSync(`${OUT}/page-1.png`, { force: true });
pages.forEach((p, i) => renameSync(`${OUT}/${p.png}`, `${OUT}/tmp-${i + 1}.png`));
pages.forEach((p, i) => { p.png = `page-${i + 1}.png`; renameSync(`${OUT}/tmp-${i + 1}.png`, `${OUT}/${p.png}`); });

// Every line read off the screen is in the cartridge's roll.
for (const p of pages) for (const l of p.lines) if (!cartLines.has(l)) throw new Error(`"${l}" on ${p.png} is not in the cartridge's roll`);
const shown = new Set(pages.flatMap((p) => p.lines));
for (const p of pages) console.log(p.png, p.frame, p.lines.join(' | '));
for (const c of cart) if (!shown.has(c.text.replace(/ +/g, ' '))) throw new Error(`"${c.text}" is in the cartridge's roll but on no page`);

/** Roles: a coloured line is a heading, the white lines under it its names (the title and the closing lines are not roles). */
const roles: { role: string; names: string[] }[] = [];
for (const c of cart) {
  if (c.text === 'TINY TOON ADVENTURES' || c.text === 'STAFF' || c.text === 'THANK YOU FOR PLAYING') continue;
  if (c.colour !== 0) {
    if (c.text === 'BY') roles[roles.length - 1].role += ' BY';
    else if (c.text.startsWith('1991')) roles[roles.length - 1].names.push(c.text);
    else roles.push({ role: c.text, names: [] });
  } else roles[roles.length - 1].names.push(c.text);
}
const composer = roles.filter((r) => /MUSIC|COMPOS/.test(r.role)).flatMap((r) => r.names);
const json = {
  game: 'tiny-toon-adventures',
  method: 'poke at the mode dispatch: $4C = $10, $05BA = 0 when the NMI first reaches $D5BB in mode 5 (after the title)',
  trigger: { pokes: [{ address: '$4C', value: '$10', at: 'exec $D5BB, $18 = 5' }, { address: '$05BA', value: '$00' }], frames: frame, pokedOnFrame: poked, rollOnFrame: rollStarted },
  read: 'nametable',
  encoding: 'ASCII in PRG bank 1 from $ABCD (file 0x2BDD); $FE n colour, $FD end of line, $FF end; tile = letter-$41+$0B, digits 1-10, * = ©',
  pages,
  roles,
  composer: composer.length ? composer : null,
};
writeFileSync(`${OUT}/credits.json`, JSON.stringify(json, null, 2) + '\n');
console.log(`poked on ${poked}, roll from ${rollStarted}, ${pages.length} pages, frames ${frame}`);
for (const p of pages) console.log(`-- ${p.png} (frame ${p.frame})\n  ${p.lines.join('\n  ')}`);
console.log('roles:', JSON.stringify(roles));
console.log('composer:', json.composer);
