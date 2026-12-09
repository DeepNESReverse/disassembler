/**
 * Alfred Chicken's ending credits (cast, credits, thanks), started from the first level with one poke.
 *
 * The main loop calls bank 4's $ADCF each frame, a jump through the table at $ADE1 by the game state $072C. State
 * 18 is $B4E4: `LDY #$04; LDX #$DC; LDA #$AB; JMP $CEEE` — a far call of bank 4's $ABDC, the ending: $D1 counts
 * the stages from $0F down to 1 (at $0F it sets Alfred's last scene up), then $C2/$C3 count down (at $DC the
 * next scene), and at 0 the credits proper ($AC58): the list at PRG $17D0A (records `column, ASCII text, $00,
 * $FF`; ':' stands for '.', '@' for ':'), put on the screen in the roll's own font (A = $D5) scrolled up over the stars.
 *
 * So: power on, Start on the title; when the main loop first reaches $C728 (the far call of $ADCF, the level
 * running), poke $072C = 18, $D1 = $0F, $C2/$C3 = $E0/$00. A page is taken each time the roll has moved on by
 * 176 lines; the text of a page is the nametable's rows under the scroll, and every line of the cartridge's list
 * must be on one page whole (checked).
 *   node --experimental-strip-types --no-warnings credits.ts
 * → credits/credits.json, credits/page-<n>.png
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { Machine } from './libs/kit/src/machine.ts';
import { romFile } from './libs/kit/src/rom.ts';
import { encodePng } from './libs/nes/src/png.ts';

const rom = romFile();
const prg = rom.subarray(16);
const seg = Buffer.from(prg.subarray(0x17d0a, 0x17ff0)).toString('latin1');
const list: string[] = [];
for (const r of seg.matchAll(/[\x01-\x1f]([\x20-\x5f]+)\x00\xff/g)) list.push(r[1].replace(/:/g, '.').replace(/@/g, ':'));
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

const m = new Machine(rom);
let frame = 0;
let poked = -1;
let credits = -1;
m.hooks.exec = (pc) => {
  if (pc === 0xc728 && poked < 0 && frame > 300) {
    m.ram[0x72c] = 18;
    m.ram[0xd1] = 0x0f;
    m.ram[0xc2] = 0xe0;
    m.ram[0xc3] = 0;
    poked = frame;
  }
  if (pc === 0xac58 && credits < 0) credits = frame;
};

/** The roll's font in the nametable: A = $D5 (A..Z on), ':' $D4, the rest of the punctuation found by the list check. */
const PUNCT: Record<number, string> = { 0xd4: ':', 0xce: '.', 0xf0: ' ', 0x00: ' ' };
const unknown = new Set<number>();
const font = (t: number) => {
  if (t >= 0xd5 && t < 0xd5 + 26) return String.fromCharCode(0x41 + t - 0xd5);
  if (!(t in PUNCT)) unknown.add(t);
  return PUNCT[t] ?? '?';
};

/** The screen's text: each of the 30 rows under the top line's scroll. */
function screenLines(): string[] {
  const nt = m.ppu.snapshot().nametables;
  const top = m.lineY[0];
  const out: string[] = [];
  for (let r = 0; r < 30; r++) {
    const y = (top + r * 8) % 480;
    const base = (y < 240 ? 0 : 0x800) + ((y % 240) >> 3) * 32;
    const l = Array.from(nt.subarray(base, base + 32), font).join('');
    if (/[A-Z]{2}/.test(l) && !/^\?+$/.test(l.trim())) out.push(norm(l));
  }
  return out;
}

rmSync('credits', { recursive: true, force: true });
mkdirSync('credits', { recursive: true });
const pages: { frame: number; png: string; lines: string[] }[] = [];
let lastTop = -1;
let moved = 0;
for (; frame < 8000; frame++) {
  m.frame(frame % 90 === 45 && frame > 150 && poked < 0 ? 0x08 : 0, 0);
  if (credits < 0 || frame < credits + 60) continue;
  const top = m.lineY[0];
  if (lastTop >= 0) moved += (top - lastTop + 480) % 480; // the roll goes up: the top line's plane y grows
  lastTop = top;
  const lines = screenLines();
  const done = lines.some((l) => l.startsWith('THANKS FOR')) && lines.length <= 2;
  if (!lines.length) continue;
  if (pages.length === 0 || moved >= 176 || (done && !pages.at(-1)!.lines.some((l) => l.startsWith('THANKS FOR')))) {
    const png = `page-${pages.length + 1}.png`;
    writeFileSync(`credits/${png}`, encodePng(m.ppu.pixels, 256, 240, 1));
    pages.push({ frame, png, lines });
    moved = 0;
  }
  if (done && pages.at(-1)!.lines.some((l) => l.startsWith('THANKS FOR'))) break;
}

// Every line of the cartridge's list is on some page whole.
const shown = new Set(pages.flatMap((p) => p.lines));
const missing = list.map(norm).filter((l) => !shown.has(l));
if (missing.length) console.log(`NOT ON ANY PAGE: ${missing.join(' | ')}`);

/** A role: a line ending in ':' (with the heading lines above it), or CAST / DEDICATED TO. */
const roles: { role: string; names: string[] }[] = [];
let heading: string[] = [];
for (const l of list.map(norm)) {
  if (l === 'CREDITS:' || l === 'THANKS FOR' || l === 'PLAYING.') continue;
  if (l.endsWith(':') || ['CAST', 'DEDICATED TO'].includes(l)) {
    roles.push({ role: [...heading, l.replace(/:$/, '')].join(' '), names: [] });
    heading = [];
  } else if (['ORIGINAL GAME', 'AND CHARACTERS', 'NES VERSION', 'SPECIAL THANKS'].includes(l)) heading.push(l);
  else roles.at(-1)?.names.push(l);
}
// "EVERYONE AT" / "TWILIGHT" is one name.
for (const r of roles) {
  const i = r.names.indexOf('EVERYONE AT');
  if (i >= 0) r.names.splice(i, 2, `EVERYONE AT ${r.names[i + 1]}`);
}
const composer = roles.find((r) => /MUSIC/.test(r.role))?.names ?? null;
writeFileSync(
  'credits/credits.json',
  JSON.stringify(
    {
      game: 'alfred-chicken',
      method: 'poke at the main loop ($C728, the level running): $072C = 18 (the ending state, a far call of $ABDC), $D1 = $0F, $C2/$C3 = $E0/$00',
      trigger: { pokes: [{ address: '$072C', value: '18' }, { address: '$D1', value: '$0F' }, { address: '$C2', value: '$E0' }, { address: '$C3', value: '$00' }], at: 'exec $C728', pokedOnFrame: poked, creditsOnFrame: credits, frames: frame },
      read: 'nametable',
      encoding: 'ASCII tiles, ":" is "." and "@" is ":"; the list at PRG $17D0A',
      pages,
      roles,
      composer,
    },
    null,
    2,
  ) + '\n',
);
if (unknown.size) console.log('unknown tiles', [...unknown].map((t) => t.toString(16)).join(' '));
console.log(`poked ${poked}, credits from ${credits}, ${pages.length} pages`);
for (const p of pages) console.log(`-- ${p.png} ${p.frame}: ${p.lines.join(' / ')}`);
for (const r of roles) console.log(`  ${r.role}: ${r.names.join(', ')}`);
