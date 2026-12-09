/**
 * The staff screen of Thexder (Famicom), started from the title with a call — no TAS (there is none for the
 * NES game, STATUS §1) and none of the movie's five levels shows it, so it belongs to the ending.
 *
 * The cartridge draws it in one routine at $8FA7 (file 0x0FB7): rendering off, the nametable cleared with $94
 * (the blank), then six zero-ended strings written to PPU $2109, $2169, $21AA, $220A, $226A, $22A9 from the
 * table at $909C (file 0x10AC): "PROGRAMMED BY / MOTO KANAYAMA / SHOJI SATOH / CREATED BY / HIBIKI GODAI /
 * SATOSHI UESAKA", letters A-Z = tiles $DE-$F7. Nothing in the ROM calls it by address (no `JSR $8FA7`, no
 * pointer to it, and it never runs in the movie's 20 395 frames); it is not reached from any place we could
 * find, so it is called by hand: power on, 400 frames (the title), then at the first instruction of the main
 * thread in $8000-$BFFF a return address is pushed and the PC set to $8FA7 — the routine ends with RTS.
 * The picture inherits the title's palette (one line of it is dark blue); the text is the cartridge's.
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/page-1.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Machine } from './machine.ts';
import { romFile } from './rom.ts';

const OUT = 'credits';
const ENTRY = 0x8fa7;
const TABLE = 0x10ac; // file offset of the first string ($909C)
const AT = 400;
const letter = (t: number) => (t >= 0xde && t <= 0xf7 ? String.fromCharCode(0x41 + t - 0xde) : t === 0x94 || t === 0 ? ' ' : '\u0000');

// The cartridge's six strings.
const rom = romFile();
const cart: string[] = [];
for (let i = TABLE, s = ''; cart.length < 6; i++) {
  if (rom[i] === 0) { cart.push(s); s = ''; } else s += letter(rom[i]);
}

const m = new Machine(rom);
const cpu = m.nes.cpu as unknown as { s: number; pc: number };
let frame = 0;
let jumped = -1;
m.hooks.exec = (pc) => {
  if (frame === AT && jumped < 0 && pc >= 0x8000 && pc < 0xc000) {
    const ret = pc - 1; // RTS adds 1
    m.ram[0x100 + cpu.s] = ret >> 8;
    cpu.s = (cpu.s - 1) & 0xff;
    m.ram[0x100 + cpu.s] = ret & 0xff;
    cpu.s = (cpu.s - 1) & 0xff;
    cpu.pc = ENTRY;
    jumped = frame;
  }
};
for (; frame < AT + 300; frame++) m.frame(0, 0);
if (jumped < 0) throw new Error('never jumped');
mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/page-1.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));

// The screen's text rows: each of the six strings is where the routine writes it ($2109 …).
const nt = m.ppu.snapshot().nametables;
const lines: string[] = [];
for (let r = 0; r < 30; r++) {
  let s = '';
  for (let c = 0; c < 32; c++) s += letter(nt[r * 32 + c]);
  if (!s.includes('\u0000') && s.trim()) lines.push(s.replace(/ +/g, ' ').trim());
}
if (lines.join('|') !== cart.join('|')) throw new Error(`the screen reads ${JSON.stringify(lines)}, the cartridge's table ${JSON.stringify(cart)}`);

const json = {
  game: 'thexder',
  method: 'jump: power on, 400 frames of title, then call the staff screen routine $8FA7 (push a return, PC = $8FA7) at the first main-thread instruction; no caller found in the ROM, not shown in the movie',
  trigger: { jump: { to: '$8FA7', afterFrame: AT, at: 'the first main-thread instruction in $8000-$BFFF', note: 'return address pushed; the routine ends with RTS' }, frames: AT + 300 },
  read: 'nametable',
  encoding: 'A-Z = tile $DE-$F7, blank $94, strings zero-ended at $909C (file 0x10AC)',
  pages: [{ frame: AT + 300, png: 'page-1.png', lines }],
  roles: [
    { role: 'PROGRAMMED BY', names: [cart[1], cart[2]] },
    { role: 'CREATED BY', names: [cart[4], cart[5]] },
  ],
  composer: null,
};
writeFileSync(`${OUT}/credits.json`, JSON.stringify(json, null, 2) + '\n');
console.log(lines.join('\n'));
