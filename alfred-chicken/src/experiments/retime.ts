/**
 * The bk2's presses re-timed for FCEUX. Alfred Chicken reads its pad once per main-loop pass
 * (`$8205`, right after the NMI), and the pass often takes two frames: which frames lag depends on
 * the CPU's timing, so FCEUX (OAM DMA 512 cycles) lags elsewhere than NesHawk (513) and the same rows
 * land on other passes. Here the reference machine (NesHawk's timing: `REF` flags over game.json's)
 * plays the bk2 and logs the pad each strobe latched; then this NES as FCEUX (game.json's machine)
 * is played giving strobe n the reference's n-th pad, and the rows it needed are written as an fm2.
 *
 *   REF='{"dmaCycles":513}' node --experimental-strip-types --no-warnings src/experiments/retime.ts <bk2 rows fm2 (LEAD 1)> <out.fm2> [until]
 *
 * The rows written: one per FCEUX frame up to the reference's last strobe, then the bk2's length.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { Machine } from '../../libs/kit/src/machine.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
import { readMovie } from '../../libs/kit/src/movie.ts';
import { game } from '../../libs/kit/src/game.ts';

const [src, out, untilS] = process.argv.slice(2);
const g = game();
const movie = readMovie(src);
const rows = movie.pads.slice(1);
const rows2 = movie.pad2.slice(1);
const until = Number(untilS ?? rows.length + 600);

/** Strobes: the pads latched as `$4016` goes from 1 to 0. */
function strobes(m: Machine, on: () => void) {
  let last = 0;
  m.hooks.write = (a, v) => {
    if (a === 0x4016) {
      if (last & 1 && !(v & 1)) on();
      last = v;
    }
  };
}

// 1. The reference: the bk2 as NesHawk plays it.
const ref = new Machine(romFile(), { ...g.machine, ...JSON.parse(process.env.REF ?? '{"dmaCycles":513}') });
const seq: [number, number][] = [];
const refFrameOf: number[] = [];
let f = -1;
ref.nes.beforeVblank = () => {
  f++;
  ref.nes.buttons = rows[f] ?? 0;
  ref.buttons2 = rows2[f] ?? 0;
};
strobes(ref, () => {
  seq.push([ref.nes.buttons, ref.buttons2]);
  refFrameOf.push(f);
});
while (f < until) ref.nes.runFrame();
console.log(`reference: ${seq.length} strobes to frame ${until}`);

// 2. FCEUX: strobe n gets seq[n]; the row of a frame is what was held when its strobes came.
const m = new Machine(romFile(), g.machine);
let n = 0;
let held: [number, number] = [0, 0];
const outRows: [number, number][] = [];
const conflicts: number[] = [];
let strobedThisFrame = 0;
f = -1;
m.nes.beforeVblank = () => {
  f++;
  held = seq[n] ?? [0, 0];
  outRows[f] = held;
  m.nes.buttons = held[0];
  m.buttons2 = held[1];
  strobedThisFrame = 0;
};
strobes(m, () => {
  if (strobedThisFrame) {
    // a second strobe in the frame: it latches the same row; fine only if the reference had that too
    const want = seq[n] ?? [0, 0];
    if (want[0] !== held[0] || want[1] !== held[1]) conflicts.push(f);
  }
  strobedThisFrame++;
  n++;
});
let lastStrobeFrame = 0;
while (n < seq.length && f < until + 2000) {
  const before = n;
  m.nes.runFrame();
  if (n > before) lastStrobeFrame = f;
}
console.log(`FCEUX: ${n} strobes by frame ${f} (last ${lastStrobeFrame}); conflicts ${conflicts.length}${conflicts.length ? ': ' + conflicts.slice(0, 20).join(' ') : ''}`);

// 3. The fm2: the source's header, the new rows (an fm2 row: RLDUTSBA, bit 7 first).
const fmt = (b: number) => [...'RLDUTSBA'].map((c, i) => ((b >> (7 - i)) & 1 ? c : '.')).join('');
const header = readFileSync(src, 'utf8').split('\n').filter((l) => l && l[0] !== '|');
const lines = outRows.map(([a, b]) => `|0|${fmt(a)}|${fmt(b)}||`);
writeFileSync(out, header.join('\n') + '\n' + lines.join('\n') + '\n');
console.log(`${out}: ${lines.length} rows`);
