/**
 * The ending's credit page "THE PUNISHERS:", started from the title with one jump — no play, no TAS
 * (game-kit/credits/PROMPT.md; the bot's whole-game run of STATUS found it first, at movie frame 318 194).
 *
 * The main thread (fixed bank) waits for the frame at $E862/$E865 (`$E85D`). The ending sequence is the routine at
 * $E63A (`JSR $D918; JSR $9550; JSR $90F0; JMP $E5C5`, bank 14 at $8000, bank 13 at $A000 — as they already are on the
 * title): $9550 plays the wall, the hole, the Punisher's balloon words; $90F0 then draws the credit page — `JSR $90FF`
 * selects bank 5 for a palette call, bank 13 and feeds the PPU stream at $B87A (bank 13) to `$E98F` (X/Y = stream
 * pointer, A = nametable slot; stream = `count, bytes` or `$80+count, byte` runs; tile $01-$1A = A-Z, $34 = space), and
 * `JSR $9120` waits for Start (or the timer `$E7DF`) before the title returns.
 *
 * So: power on, and the first time the main thread reaches $E862 after frame 400 move PC to $E63A (S = $FF). The page is
 * photographed 40 frames after the routine at $9120 starts to wait.
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/page-1.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Machine } from './machine.ts';
import { romFile } from './rom.ts';

const OUT = 'credits';
const m = new Machine(romFile());
let frame = 0;
let poked = -1;
let pageAt = -1;
m.hooks.exec = (pc) => {
  if (poked < 0 && frame > 400 && pc === 0xe862) {
    m.cpu.pc = 0xe63a;
    m.cpu.s = 0xff;
    poked = frame;
  }
  if (pc === 0x9120 && poked >= 0 && pageAt < 0 && m.bankAt(0x8000) === 14) pageAt = frame;
};

/** The screen's tile rows as text: $01-$1A = A-Z, $34 = space, other tiles are drawing. */
const rowsOf = () => {
  const nt = m.ppu.snapshot().nametables;
  const rows: string[] = [];
  for (let r = 0; r < 30; r++) {
    let s = '';
    for (let c = 0; c < 32; c++) {
      const t = nt[r * 32 + c];
      s += t >= 1 && t <= 26 ? String.fromCharCode(0x40 + t) : t === 0x34 ? ' ' : '·';
    }
    rows.push(s);
  }
  return rows;
};

mkdirSync(OUT, { recursive: true });
let lines: string[] = [];
let png = '';
let shotFrame = -1;
for (; frame < 9000; frame++) {
  m.frame(0);
  if (pageAt >= 0 && frame === pageAt + 40) {
    png = 'page-1.png';
    writeFileSync(`${OUT}/${png}`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
    lines = rowsOf().map((r) => r.replace(/·/g, ' ').trim()).filter((r) => /[A-Z]{3}/.test(r));
    shotFrame = frame;
    break;
  }
}
// The heading is two lines, "THE" and "PUNISHERS:" (the colon is a tile of its own, so it reads as a gap).
if (lines[0] === 'THE' && lines[1]?.startsWith('PUNISHERS')) lines.splice(0, 2, 'THE PUNISHERS:');
const names = lines.slice(1);
writeFileSync(
  `${OUT}/credits.json`,
  JSON.stringify(
    {
      game: 'punisher-the',
      method: 'jump to the ending routine $E63A (S=$FF) from the title wait loop $E862 after frame 400; the credit page is drawn by $90F0',
      trigger: { jump: { pc: '$E63A', sp: '$FF', at: 'exec $E862, frame > 400' }, frames: frame, jumpedOnFrame: poked, pageWaitsOnFrame: pageAt },
      read: 'nametable',
      encoding: 'tile $01-$1A = A-Z, $34 = space; the page is a PPU stream at $B87A (PRG bank 13): count+bytes or $80+count runs',
      pages: [{ frame: shotFrame, png, lines }],
      roles: [{ role: 'THE PUNISHERS', names }],
      composer: null,
    },
    null,
    2,
  ) + '\n',
);
console.log(`jumped on ${poked}, page waits from ${pageAt}, photographed ${shotFrame}`);
console.log(lines.join('\n'));
