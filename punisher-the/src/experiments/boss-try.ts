/**
 * A boss fight played by the bot from the room's first frame (a cached state of the movie): how many
 * frames until the boss's damage `$06E5` reaches the room's full bar (`$87A1 + room`, 127; `$A65A`
 * adds each hit, STATUS §11), and what each hit came from (the caller of `$A65A`, the damage in
 * `$71/$72`). LOG=n prints the live slots (type, `$037B`, box) every n frames.
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/experiments/boss-try.ts <from> [max frames] [bot options as JSON]
 */
import { Bot } from '../bot.ts';
import { Run } from '../run.ts';

const from = Number(process.argv[2]);
const max = Number(process.argv[3] ?? 40000);
const opts = JSON.parse(process.argv[4] ?? '{}');
const run = Run.at(from);
const m = run.m;
const bot = new Bot(opts);
bot.attach(m);
const cpu = m.nes.cpu as unknown as { s: number };
const hits = new Map<string, { n: number; dmg: number }>();
const before = m.hooks.exec;
m.hooks.exec = (pc) => {
  before?.(pc);
  if (pc !== 0xa65a || m.prgOffset(pc) !== 0x1865a) return;
  const lo = m.peek(0x100 + ((cpu.s + 1) & 0xff));
  const hi = m.peek(0x100 + ((cpu.s + 2) & 0xff));
  const k = `$${(((hi << 8) | lo) - 2).toString(16)}`;
  const e = hits.get(k) ?? { n: 0, dmg: 0 };
  e.n++;
  e.dmg += (m.ram[0x71] | (m.ram[0x72] << 8)) / 256;
  hits.set(k, e);
};
// The bot drives the pads from here: the movie's are replaced.
m.nes.beforeVblank = () => {
  m.nes.buttons = bot.pad(m.ram);
};
const full = 127;
const log = Number(process.env.LOG ?? 0);
let f = 0;
for (; f < max && m.ram[0x6e5] < full; f++) {
  m.frame(m.nes.buttons);
  if (log && f % log === 0) {
    const r = m.ram;
    const live = [];
    for (let s = 0; s < 30; s++) {
      if (r[0x37b + s] === 0xff) continue;
      const box = bot.boxes.get(s);
      live.push(`${s}:t${r[0x579 + s].toString(16)} k${r[0x37b + s].toString(16)} @${r[0x3b7 + s] | (r[0x3d5 + s] << 8)},${r[0x44d + s]}${box && bot.frame - box.frame < 30 ? ` box ${box.x | 0},${box.y | 0} ${box.w}x${box.h}` : ''}`);
    }
    console.log(`+${f} damage ${r[0x6e5]} crosshair ${r[0x32b]},${r[0x32c]} | ${live.join('  ')}`);
  }
}
console.log(`${m.ram[0x6e5] >= full ? 'beaten' : 'not beaten'} after ${f} frames (damage ${m.ram[0x6e5]})`);
for (const [k, e] of hits) console.log(`  ${k}: ${e.n} hits, ${e.dmg.toFixed(1)} damage`);
