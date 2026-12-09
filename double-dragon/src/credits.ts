/**
 * Double Dragon's staff roll — in the cartridge, never shown by the game: called here by hand.
 *
 * The roll is PRG bank 0's $BBBE (`LDA #$0F; JSR $FEC6` — its own tune $0F — then the text scrolled up a pixel a
 * frame, a line drawn every 8 by `JSR $BBF8`, the lines through the pointers at $BC31-$BC48, the text at PRG
 * $3A6C: A = $D0, '.' = $ED). Nothing jumps to it: no `JSR/JMP $BBBE`, no pointer, no `LDA #$BB` but its own, in
 * the USA, Japan and Europe cartridges alike. Mode A's ending is the bedroom scene, then $3D (the mission) wraps
 * to 0 at $E765 and the game goes on from mission 1 (credits/NOTES.md).
 *
 * The call: the main thread at the top of its loop ($E45F, entered from `JMP $E45F`), at the first one after
 * the TAS's frame 1000 (a mission running) — push $E45E (the roll's RTS comes back to the loop), push $BBBD,
 * A = 0, PC = $FEEE: the game's own bank switch selects PRG bank 0 at $8000 and its RTS lands on $BBBE.
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json, credits/page-<n>.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';

const OUT = 'credits';
const run = new Run();
run.to(2000);
const m = run.m;
const cpu = (m.nes as unknown as { cpu: { pc: number; s: number; a: number } }).cpu;
let called = -1;
let back = -1;
const push = (v: number) => {
  m.ram[0x100 + cpu.s] = v;
  cpu.s = (cpu.s - 1) & 0xff;
};
m.hooks.exec = (pc) => {
  if (pc === 0xe57c && called < 0) {
    // The mission loop's top (entered by `JMP $E57C`, once a frame): the roll's RTS comes back here ($E57B + 1).
    push(0xe5);
    push(0x7b);
    push(0xbb);
    push(0xbd);
    cpu.a = 0;
    cpu.pc = 0xfeee;
    called = run.frame;
  } else if (pc === 0xbbf7 && called >= 0 && back < 0) back = run.frame; // the roll's RTS
};

/** The roll's font: $D0-$E9 A-Z, $ED '.', $00 a space; the rest are the portraits' tiles. */
const ch = (t: number) => (t >= 0xd0 && t <= 0xe9 ? String.fromCharCode(0x41 + t - 0xd0) : t === 0xed ? '.' : t === 0 ? ' ' : '·');
function lines(nt: Uint8Array, top: number): string[] {
  const out: string[] = [];
  for (let r = 0; r < 60; r++) {
    const row = (top + r) % 60; // two nametables stacked: the roll scrolls through both
    const base = (row < 30 ? 0 : 0x800) + (row % 30) * 32;
    const l = Array.from(nt.subarray(base, base + 32), ch).join('').replace(/·/g, ' ').trim();
    if (/[A-Z]{2}/.test(l)) out.push(l);
  }
  return out;
}

mkdirSync(OUT, { recursive: true });
const frames: { frame: number; png: Uint8Array; text: string[] }[] = [];
for (let f = 2000; f < 2000 + 9000 && back < 0; f++) {
  run.to(f + 1);
  if (called >= 0 && (run.frame - called) % 8 === 0) {
    const snap = m.ppu.snapshot();
    frames.push({ frame: run.frame, png: encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1), text: lines(snap.nametables, 0) });
  }
}
console.log(`called on ${called}, back in the loop on ${back}, ${frames.length} stills`);
mkdirSync(`${OUT}/all`, { recursive: true });
for (const fr of frames) writeFileSync(`${OUT}/all/f-${fr.frame}.png`, fr.png);
