/**
 * Sprite 0 (the status bar's split, polled at $D1C4) per frame, in FCEUX's capture and here, over a
 * stretch of the run: its four bytes in the sprite page $0200 and, here, the line the hit came on.
 *   node --experimental-strip-types --no-warnings src/experiments/sprite0.ts <from> <to>
 */
import { readCapture } from '../capture.ts';
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const theirs = new Map<number, string>();
const hex = (b: Uint8Array) => [...b].map((v) => v.toString(16).padStart(2, '0')).join(' ');
for (const c of readCapture()) if (c.frame >= from && c.frame <= to) theirs.set(c.frame, hex(c.ram.subarray(0x200, 0x204)));

const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; status: number };
let hitLine = -1;
let line = 0;
const scan = ppu.scanline.bind(ppu);
ppu.scanline = (l) => {
  line = l;
  scan(l);
};
const read = m.hooks.read;
m.hooks.read = (a, v) => {
  read?.(a, v);
  if (a === 0x2002 && v & 0x40 && hitLine < 0) hitLine = line;
};
run.to(from - 1);
for (let f = from; f <= to; f++) {
  hitLine = -1;
  run.to(f);
  console.log(`frame ${f}: FCEUX ${theirs.get(f)}  here ${hex(m.ram.subarray(0x200, 0x204))}  hit seen at line ${hitLine}  $2001 ${m.lineMask[100].toString(16)}`);
}
