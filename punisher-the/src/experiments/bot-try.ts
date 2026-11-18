/**
 * The bot's aim tried on one spot: the movie `MOVIE=` played to frame `at` (with `GENIE=XTKZVOXK`),
 * then the bot with each aim (aimUp × aimRight) for N frames from that same state; per variant, the
 * hit points it took off enemies (slots 2-13), the slots emptied, and the scroll reached.
 *   MOVIE=… GENIE=XTKZVOXK node --experimental-strip-types --no-warnings src/experiments/bot-try.ts <at> <N> [ups] [rights]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Bot } from '../bot.ts';
import { loadState, saveState } from '../machine.ts';
import { Run } from '../run.ts';

const [at, n] = process.argv.slice(2, 4).map(Number);
const ups = (process.argv[4] ?? '8,16,24,32,40').split(',').map(Number);
const rights = (process.argv[5] ?? '0,8,14').split(',').map(Number);
mkdirSync('runs/press', { recursive: true });
const run = Run.at(at);
const m = run.m;
m.nes.beforeVblank = undefined;
const start = saveState(m);
for (const aimUp of ups)
  for (const aimRight of rights) {
    loadState(m, start);
    const bot = new Bot({ aimUp, aimRight });
    m.hooks.exec = undefined;
    bot.attach(m);
    m.hooks.write = (a, v) => {
      if (a === 0x141 && v & 0x80) console.log(`  music $${(v & 0x7f).toString(16)} after ${bot.frame} frames`);
    };
    let damage = 0;
    let emptied = 0;
    let prev = m.ram.slice();
    for (let i = 0; i < n; i++) {
      m.frame(bot.pad(m.ram));
      if (process.env.BOT_DEBUG && i % 30 === 0) writeFileSync(`runs/press/bot-${i}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
      for (let s = 2; s < 14; s++) {
        const a = prev[0x37b + s];
        const b = m.ram[0x37b + s];
        if (a !== 0xff && b === 0xff) emptied++;
        else if (a !== 0xff && b !== 0xff && b < a && a < 0x80) damage += a - b;
      }
      prev = m.ram.slice();
    }
    if (process.env.BOT_DEBUG) for (let sl = 0; sl < 30; sl++) if (m.ram[0x37b + sl] !== 0xff) console.log(`  slot ${sl}: kind ${m.ram[0x37b + sl].toString(16)} type ${m.ram[0x579 + sl].toString(16)} script ${m.ram[0x53d + sl].toString(16)} pos ${m.ram[0x501 + sl]} x ${(m.ram[0x3b7 + sl] | (m.ram[0x3d5 + sl] << 8)).toString(16)} y ${m.ram[0x44d + sl]}`);
    console.log(`aimUp ${aimUp} aimRight ${aimRight}: damage ${damage}, emptied ${emptied}, scroll ${(m.ram[0xc9] | (m.ram[0xca] << 8)).toString(16)}`);
  }
