/**
 * The loaders' vblank races (`$E868`, STATUS §2) taken from an FCEUX capture, one by one: this NES
 * plays the movie in step with the capture; where they part, it goes back a little, makes the last
 * poll that missed the flag by a few cycles win (machine.ts `POLL_WIN`, on that frame only), and
 * tries again. Out: the frames to pin, as `POLL_WIN_AT=` for every later tool.
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/pin-races.ts [until] [out, fceux/<movie>.pins]
 * Compares RAM at line 241 as sync.ts does (`$10-$7FF` but the stack page and `IGNORE=`).
 */
import { writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { readCapture } from './capture.ts';
import { Machine, loadState, saveState } from './machine.ts';
import { romFile } from './rom.ts';
import { FM2, fm2Pads } from './run.ts';

process.env.POLL_WIN ??= '14';
const until = Number(process.argv[2] ?? Infinity);
const outPath = process.argv[3] ?? `fceux/${basename(FM2, '.fm2')}.pins`;
const IGNORE = new Set((process.env.IGNORE ?? '200,201').split(',').filter(Boolean).map((h) => parseInt(h, 16)));
const pads = fm2Pads(FM2);
const pads2 = fm2Pads(FM2, 2);

const m = new Machine(romFile());
const pins: number[] = [];
const setPins = () => {
  (m.pollWinAt as number[][]).splice(0, m.pollWinAt.length, ...pins.map((f) => [f, f]));
  if (!pins.length) (m.pollWinAt as number[][]).push([-1, -1]);
};
setPins();
// Near misses: the frames a poll read the flag clear less than POLL_WIN cycles before it rose.
const near: number[] = [];
m.hooks.read = (a, v) => {
  if ((a & 0xe007) !== 0x2002 || m.pc !== 0xe868 || v & 0x80) return;
  const flagAt = m.nes.frame * 29780.5 + (241 * 341 + 1) / 3;
  const early = flagAt - (m.nes.cpu.cycles + 3);
  if (early > 0 && early <= m.pollWin && near.at(-1) !== m.nes.frame) near.push(m.nes.frame);
};

// The capture streamed; the last frames kept to go back over.
const capture = readCapture();
const theirs = new Map<number, Uint8Array>();
let read = 0;
const captured = (f: number) => {
  while (read < f) {
    const c = capture.next();
    if (c.done) return undefined;
    read = c.value.frame;
    theirs.set(read, c.value.ram.slice());
    theirs.delete(read - 400);
  }
  return theirs.get(f);
};

let at = 2; // the capture frame the next line 241 ends (sync.ts --off 2)
let bad = -1;
// Parted only when three frames running differ: a loader caught a frame apart in time can leave one
// frame's snapshot a little ahead and come back.
let runStart = -1;
let runLen = 0;
m.nes.beforeVblank = () => {
  const c = captured(at);
  if (c && at >= 3 && bad < 0) {
    let differs = false;
    for (let a = 0x10; a < 0x800 && !differs; a++) {
      if ((a >= 0x100 && a < 0x200) || IGNORE.has(a)) continue;
      if (m.ram[a] !== c[a]) differs = true;
    }
    if (!differs) runLen = 0;
    else if (runLen++ === 0) runStart = at;
    if (runLen >= 3) bad = runStart;
  }
  m.nes.buttons = pads[at] ?? 0;
  m.nes.buttons2 = pads2[at] ?? 0;
  at++;
};
const ring: { at: number; state: ReturnType<typeof saveState>; near: number }[] = [];
const end = Math.min(until, pads.length - 1);
const tried = new Set<number>();
let lastBad = -1;
while (at < end) {
  if (at % 60 === 0 && ring.at(-1)?.at !== at) {
    ring.push({ at, state: saveState(m, true), near: near.length });
    if (ring.length > 6) ring.shift();
  }
  m.frame(m.nes.buttons);
  if (bad < 0) continue;
  // Parted at `bad`: pin a near miss of the frames just before it not tried yet (newest first),
  // from a state before it; a pin that did not move the parting on is taken back.
  if (bad > lastBad) {
    tried.clear();
    lastBad = bad;
  } else pins.pop();
  const miss = [...near].reverse().find((f) => f >= bad - 15 && f <= bad && !pins.includes(f) && !tried.has(f));
  const back = ring.find((r) => r.at < (miss ?? Infinity) - 2 && r.at <= bad);
  if (miss === undefined || !back) {
    console.log(`frame ${bad}: parted, and no race left to pin (near misses ${near.slice(-4).join(' ')}); stop`);
    break;
  }
  tried.add(miss);
  pins.push(miss);
  setPins();
  console.log(`frame ${bad}: parted; pin the poll of NES frame ${miss}, back to ${back.at}`);
  loadState(m, back.state);
  near.length = back.near;
  at = back.at;
  bad = -1;
  runLen = 0;
  while (ring.length && ring[ring.length - 1].at > back.at) ring.pop();
}
writeFileSync(outPath, pins.join(',') + '\n');
console.log(`in step to frame ${at}; ${pins.length} pins -> ${outPath}: ${pins.join(',')}`);
