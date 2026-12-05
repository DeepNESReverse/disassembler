/**
 * Does the TAS play the same on this NES as in FCEUX? The capture's pads are played here and the
 * RAM after every frame is compared with the FCEUX capture's (fceux/movie_capture.play.txt).
 *   node --experimental-strip-types --no-warnings libs/kit/src/sync.ts [--off N] [--until F] [--at240] [--quiet]
 *
 * Defaults from game.json `sync` (`off`, `at240`, `ignore`: hex cells or ranges) and the machine
 * from `machine` (DESYNC.md: which flag for which desync). A frame of FCEUX's ends at line 241 before
 * the NMI, not at line 261 as this NES's runFrame does: that is where its RAM is read and where its
 * next pad takes over (`nes.beforeVblank`; game.json `run.padsAt` 240 moves the pad to line 240).
 * Cells ignored: $00-$0F (scratch), the stack page, and `ignore` / `IGNORE=552,…`.
 *
 * The last line is the result to quote in STATUS §3:
 *   off 0: first bad frame 5448, bad frames 23 of 48619
 * `--json <file>` also writes { firstBad, bad, frames, perFrame: [[frame, cells], …] }.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Machine } from './machine.ts';
import { romFile } from './rom.ts';
import { readCapture } from './capture.ts';
import { readMovie } from './movie.ts';
import { cellsOf, game, inGame } from './game.ts';

const g = game();
const args = process.argv.slice(2);
const opt = (k: string, d: number) => (args.includes(k) ? Number(args[args.indexOf(k) + 1]) : d);
// The capture frame the first line 241 of this NES ends (FCEUX's power-on frame count).
const off = opt('--off', g.sync?.off ?? 0);
const until = opt('--until', Infinity);
const quiet = args.includes('--quiet');
const jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
const IGNORE = cellsOf([...(g.sync?.ignore ?? []), ...(process.env.IGNORE ?? '').split(',').filter(Boolean)]);

const byFrame = new Map<number, { pad: number; ram: Uint8Array }>();
for (const c of readCapture()) byFrame.set(c.frame, { pad: c.pad, ram: c.ram.slice() });
const m = new Machine(romFile(), g.machine);
if (g.setup) (await import(pathToFileURL(inGame(g.setup)).href)).setup?.(m);
// The movie's soft resets (its first field's bit 0), pressed where their frame starts; the one on
// frame 1 is the power-on itself.
const movie = readMovie();
const resets = [...movie.commands].filter(([f, c]) => c & 1 && f > 1).map(([f]) => f);
let at = off; // the capture frame the next line 241 ends
let reported = 0;
let firstBad = -1;
let done = false;
const perFrame: [number, number][] = [];
// `--at240`: compare the RAM as line 240 starts, where FCEUX's frame (and its capture's RAM) ends,
// instead of at line 241; a game that writes during line 240 differs at 241 by those writes only.
const at240 = args.includes('--at240') || (g.sync?.at240 ?? false);
const ram240 = new Uint8Array(0x800);
const ppu = m.ppu as unknown as { scanline(l: number): void };
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  if (line === 240) ram240.set(m.ram);
  scanline(line);
};
if (g.run?.padsAt === 240)
  m.atFrameStart = () => {
    m.nes.buttons = byFrame.get(at + 1)?.pad ?? 0;
    m.buttons2 = movie.pad2[at + 1] ?? 0;
  };
m.nes.beforeVblank = () => {
  const c = byFrame.get(at);
  // `--off 0`: this NES's first line 241 comes before FCEUX's first frame ends (machine.ts'
  // FCEUX power-on), so there is no capture frame to compare there yet.
  if ((!c && at > 0) || at > until) {
    done = true;
    return;
  }
  if (c && at >= 3) {
    const diff: string[] = [];
    const ram = at240 ? ram240 : m.ram;
    for (let a = 0x10; a < 0x800; a++) {
      if ((a >= 0x100 && a < 0x200) || IGNORE.has(a)) continue;
      if (ram[a] !== c.ram[a]) diff.push(`${a.toString(16).padStart(4, '0')}:${ram[a].toString(16)}/${c.ram[a].toString(16)}`);
    }
    if (diff.length) {
      if (firstBad < 0) firstBad = at;
      perFrame.push([at, diff.length]);
      if ((reported++ < 12 || process.env.ALL) && !quiet) console.log(`frame ${at}: ${diff.length} cells  ${diff.slice(0, 14).join(' ')}`);
    }
  }
  // FCEUX's frame at+1 starts now, with its pad (the capture's own record of it).
  if (resets.includes(at + 2)) m.softReset(); // pressed at the next line 240, where FCEUX's frame at + 2 starts
  m.nes.buttons = byFrame.get(at + 1)?.pad ?? 0;
  m.buttons2 = movie.pad2[at + 1] ?? 0; // the capture logs pad 1 only; pad 2 is the movie's
  at++;
  if (at % 5000 === 0 && !quiet) console.log(`frame ${at}: ${reported} bad frames so far`);
};
while (!done) m.frame(m.nes.buttons, m.buttons2);
if (jsonOut) mkdirSync(dirname(jsonOut), { recursive: true });
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ off, firstBad, bad: reported, frames: at - 3, perFrame }) + '\n');
console.log(`off ${off}: first bad frame ${firstBad}, bad frames ${reported} of ${at - 3}`);
