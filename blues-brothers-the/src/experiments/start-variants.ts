/**
 * Why the TAS (1390M) loses its first Start presses, and which start state makes it play.
 * The licence/title loop ($F52B → $B5F0 → $B62D, pad into $73) runs every second frame, so the pad
 * is read on one frame parity only. Each variant plays the whole movie on the headless NES and
 * prints the game's mode $37, the chapter-ish cells $80/$81/$38/$7D and the frames that read $4016.
 *   STATES=0 node --experimental-strip-types --no-warnings src/experiments/start-variants.ts <variant> [last frame]
 * Found (2026-12-05): the licence screen's loop $F740 waits two NMIs ($FC22 twice) and then reads the
 * pad ($B5F0 → $B62D, into $73/$74; A or Start = $90 leaves), so on FCEUX 2.6.6's boot it reads on
 * even frames only and the TAS's Start on 37/47/55 (odd) is never seen. RAM does not matter (the boot
 * at bank 5 $BE3F clears $00-$FF and $0300-$07FF; zeros/FF/FCEUX's pattern play the same).
 *   early1                       chapters 1-3 ($37 0→1→2→3 at 1698/3071/5420), dies in chapter 4, game over 10377
 *   early1+opt-fceuxClock-false  plays through: chapter 5 at 8476, the ending ($37 = 5) at 13179
 * The same as game.json run.first 1 (+ machine.fceuxClock false), checked with GAME_DIR on a copy.
 * variants (joined with +, e.g. early1+lives2): base | delay1 (one more leading frame: the pads a frame later) | early1 (a frame fewer)
 *           | earlyN | slipF / holdF (a frame dropped/doubled at F) | opt-<option>-<value> (a machine option)
 *           | lives<N> ($0428/$0429 = N) | zeros (RAM zeros at power-on) | ffram | reset1 (a soft reset pressed on frame 1 too)
 */
import { Run } from '../../libs/kit/src/run.ts';
import { Machine, machineOptions } from '../../libs/kit/src/machine.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
import { game, inGame } from '../../libs/kit/src/game.ts';
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/kit/libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/kit/libs/nes/src/ppu.ts';

const variant = process.argv[2] ?? 'base';
const flags = new Set(variant.split('+'));
const lives = [...flags].find((x) => x.startsWith('lives'));
const last = Number(process.argv[3] ?? 13208);
const g = game();
// opt-<name>-<value>: a machine option (e.g. opt-dmaCycles-513, opt-ppuBus-0); the env names (FIX_Y=0, …) work as well
const given: Record<string, unknown> = { ...g.machine, fceuxRam: !flags.has('zeros') };
for (const x of flags) if (x.startsWith('opt-')) {
  const [, k, v] = x.split('-');
  given[k] = v === 'line' ? v : v === 'true' ? true : v === 'false' ? false : Number(v);
}
const m = new Machine(romFile(), machineOptions(given));
if (flags.has('ffram')) m.ram.fill(0xff);
const run = new Run(m);
if (flags.has('delay1')) { run.pads.unshift(0); run.pads2.unshift(0); }
// earlyN: the pads N frames earlier (N leading frames fewer)
const early = [...flags].find((x) => x.startsWith('early'));
if (early) for (let i = Number(early.slice(5)); i > 0; i--) { run.pads.shift(); run.pads2.shift(); }
// slipF: from movie frame F on the pads one frame earlier (pad F dropped); holdF: one frame later (pad F doubled)
for (const x of flags) {
  if (x.startsWith('slip')) { const f = Number(x.slice(4)); run.pads.splice(f, 1); run.pads2.splice(f, 1); }
  if (x.startsWith('hold')) { const f = Number(x.slice(4)); run.pads.splice(f, 0, run.pads[f]); run.pads2.splice(f, 0, run.pads2[f]); }
}
if (flags.has('reset1')) (run.resets as number[]).push(2);
// livesN: $0428/$0429 (lives of player 1/2, never set on the power-on path $F4D5) = N at power-on
if (lives) m.ram[0x428] = m.ram[0x429] = Number(lives.slice(5));
let reads = 0;
m.hooks.read = (a) => { if (a === 0x4016) reads++; };
const marks = new Set([20, 37, 38, 47, 48, 55, 56, 125, 200, 400, 1000, 1500, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 11000, 12000, 13000, 13208]);
const h = (a: number) => m.ram[a].toString(16).padStart(2, '0');
let firstStartRead = -1;
// STILLS=f,f,… saves runs/stills-<variant>/f-NNNNN.png
const stills = new Set((process.env.STILLS ?? '').split(',').filter(Boolean).map(Number));
const out = inGame(`runs/stills-${variant}`);
if (stills.size) mkdirSync(out, { recursive: true });
let mode = -1;
// WATCH=42a,428 prints every change of those cells (frame:value) at the end
const watch = (process.env.WATCH ?? '').split(',').filter(Boolean).map((x) => parseInt(x, 16));
const watched = watch.map(() => [] as string[]);
const wlast = watch.map(() => -1);
const changes: string[] = [];
for (let f = 0; f <= last; f++) {
  reads = 0;
  run.to(f);
  if (firstStartRead < 0 && reads && run.pads[f - 1] & 0x08) firstStartRead = f;
  if (m.ram[0x37] !== mode) { mode = m.ram[0x37]; changes.push(`${f}:${h(0x37)}`); }
  watch.forEach((c, i) => {
    if (m.ram[c] !== wlast[i]) {
      wlast[i] = m.ram[c];
      watched[i].push(`${f}:${h(c)}`);
    }
  });
  if (stills.has(f)) writeFileSync(`${out}/f-${String(f).padStart(5, '0')}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
  if (marks.has(f)) console.log(`${variant} f${f} read=${reads ? 'y' : 'n'} $37=${h(0x37)} $80=${h(0x80)} $81=${h(0x81)} $82=${h(0x82)} $38=${h(0x38)} $7D=${h(0x7d)} $73=${h(0x73)} lives=${h(0x428)} $792=${h(0x792)}`);
}
console.log(`${variant}: $37 changes (frame:value) ${changes.join(' ')}`);
watch.forEach((c, i) => console.log(`${variant}: cell ${c.toString(16)} changes ${watched[i].join(' ')}`));
console.log(`${variant}: first frame reading a pad with Start ${firstStartRead}`);
