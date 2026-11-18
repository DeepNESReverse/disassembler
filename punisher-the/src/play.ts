/**
 * The bot (bot.ts) plays the game on this NES from power-on, with the immortality code on, and the
 * pads it pressed are written as an FCEUX movie, so FCEUX (capture.sh, CAPTURE_GENIE=XTKZVOXK)
 * plays the same game (STATUS §4).
 *   node --experimental-strip-types --no-warnings src/play.ts <frames> [out.fm2, fceux/bot.fm2]
 * Logs the sound driver's music requests, the part cell `$00CC` and the scroll as it goes, with a
 * picture every SHOT=600 frames in runs/play/.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Bot } from './bot.ts';
import { Machine } from './machine.ts';
import { romFile } from './rom.ts';
import { FM2, FM2_PUBLISHED, Run, drainBoss, fm2Pads } from './run.ts';

process.env.GENIE ??= 'XTKZVOXK,AAVXNPZA,SZUZPVSE,XTSVSNXK';
const [n = 20000] = process.argv.slice(2, 3).map(Number);
const outPath = process.argv[3] ?? 'fceux/bot.fm2';
const shotEvery = Number(process.env.SHOT ?? 600);
mkdirSync('runs/play', { recursive: true });

// `MOVIE=<fm2> RESUME=<f>`: go on from that movie's frame f (a cached state, run.ts `at`), keeping its
// rows up to there.
const resume = process.env.RESUME ? Number(process.env.RESUME) : -1;
const m = resume >= 0 ? Run.at(resume).m : new Machine(romFile());
const bot = new Bot();
bot.attach(m);
// Movie frames 1 and 2 end before this NES's first line 241 (run.ts FIRST): nothing reads them.
const pads: number[] = resume >= 0 ? fm2Pads(FM2).slice(0, resume + 1) : [0, 0];
let frame = resume >= 0 ? resume + 1 : 2;
let next = 0;
m.nes.beforeVblank = () => {
  frame++;
  drainBoss(m.ram, frame);
  next = bot.pad(m.ram);
  pads.push(next);
  m.nes.buttons = next;
};
m.hooks.write = (a, v) => {
  if (a === 0x141 && v & 0x80) console.log(`frame ${frame}: music $${(v & 0x7f).toString(16)}`);
};
let part = -1;
while (frame < n) {
  m.frame(m.nes.buttons);
  const r = m.ram;
  if (r[0xcc] !== part) {
    part = r[0xcc];
    console.log(`frame ${frame}: part $00CC=${part}, scroll ${(r[0xc9] | (r[0xca] << 8)).toString(16)}`);
  }
  if (frame % 2000 === 0) console.log(`frame ${frame}: scroll ${(r[0xc9] | (r[0xca] << 8)).toString(16)}, health ${r[0x312]}, enemies ${[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].filter((s) => r[0x37b + s] !== 0xff).length}`);
  if (frame % shotEvery === 0) writeFileSync(`runs/play/${frame}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
}

const row = (p: number) => [...'RLDUTSBA'].map((c, i) => (p & (1 << (7 - i)) ? c : '.')).join('');
const head = readFileSync(FM2_PUBLISHED, 'utf8')
  .split('\n')
  .filter((l) => l && !l.startsWith('|') && !l.startsWith('length') && !l.startsWith('comment'));
head.push('comment author src/play.ts (a bot, with Game Genie XTKZVOXK, AAVXNPZA, SZUZPVSE, XTSVSNXK on)', `length ${pads.length}`);
writeFileSync(outPath, head.join('\n') + '\n' + pads.map((p) => `|0|${row(p)}|........||`).join('\n') + '\n');
console.log(`${pads.length} frames -> ${outPath}`);
