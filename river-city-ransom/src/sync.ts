/**
 * Does the TAS play the same on this NES as in FCEUX? The capture's pads are played here and the
 * RAM after every frame is compared with the FCEUX capture's.
 *   node --experimental-strip-types --no-warnings src/sync.ts [--off N] [--until F] [--quiet]
 *
 * A frame of FCEUX's ends at line 241 before the NMI, not at line 261 as this NES's runFrame does:
 * that is where its RAM is read and where its next pad takes over (`nes.beforeVblank`). So the
 * compare and the pad change both happen there. Cells ignored: $00-$0F (scratch) and the stack page;
 * `IGNORE=552,…` adds more.
 */
import { Machine } from './machine.ts';
import { romFile } from './rom.ts';
import { readCapture } from './capture.ts';
import { readMovie } from './movie.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: number) => (args.includes(k) ? Number(args[args.indexOf(k) + 1]) : d);
// The capture frame the first line 241 of this NES ends (FCEUX's power-on frame count).
const off = opt('--off', 0);
const until = opt('--until', Infinity);
const quiet = args.includes('--quiet');
const IGNORE = new Set((process.env.IGNORE ?? '').split(',').filter(Boolean).map((h) => parseInt(h, 16)));

const byFrame = new Map<number, { pad: number; ram: Uint8Array }>();
for (const c of readCapture()) byFrame.set(c.frame, { pad: c.pad, ram: c.ram.slice() });
const m = new Machine(romFile());
// The movie's soft resets (its first field's bit 0), pressed where their frame starts; the one on
// frame 1 is the power-on itself.
const movie = readMovie();
const resets = [...movie.commands].filter(([f, c]) => c & 1 && f > 1).map(([f]) => f);
let at = off; // the capture frame the next line 241 ends
let reported = 0;
let firstBad = -1;
let done = false;
// `--at240`: compare the RAM as line 240 starts, where FCEUX's frame (and its capture's RAM) ends,
// instead of at line 241; a game that writes during line 240 differs at 241 by those writes only.
const at240 = args.includes('--at240');
const ram240 = new Uint8Array(0x800);
const ppu = m.ppu as unknown as { scanline(l: number): void };
const scanline = ppu.scanline.bind(ppu);
// FCEUX's frame starts at its line 240, and so does its next pad (Battletoads & Double Dragon reads
// the pads in its main loop, at line 240 on movie frame 7 302: STATUS §3). PAD_LINE=241 is the old way.
const PAD_LINE = Number(process.env.PAD_LINE ?? 240);
ppu.scanline = (line) => {
  if (line === 240) ram240.set(m.ram);
  if (line === 240 && PAD_LINE === 240) {
    m.nes.buttons = byFrame.get(at + 1)?.pad ?? 0;
    m.buttons2 = movie.pad2[at + 1] ?? 0;
  }
  scanline(line);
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
console.log(`off ${off}: first bad frame ${firstBad}, bad frames ${reported} of ${at - 3}`);
