/**
 * §39: the T-800 drawn as the bar's boss — the drawer's 4-byte entries ($8807 + 4n, bank 4) of the T-800's
 * frames $001-$01B overwritten in a ROM copy with the boss's entries (MAP), then the run played and
 * whole screens taken at FRAMES -> runs/skin-try.png (2 x 3 screens).
 *   node --experimental-strip-types --no-warnings src/experiments/skin-try.ts [frames, default 1530,1545,1607,1725,1803,2640]
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { WIDTH } from '../../libs/nes/src/ppu.ts';
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';
import { Run } from '../run.ts';

export const MAP: Record<number, number> = {
  0x001: 0x097, 0x002: 0x099, 0x003: 0x09a, 0x004: 0x09b, 0x005: 0x09c, 0x006: 0x09d, 0x007: 0x095,
  0x008: 0x09e, 0x009: 0x099, 0x00a: 0x09b, 0x00b: 0x08d, 0x00c: 0x08d, 0x00d: 0x095, 0x00e: 0x095,
  0x00f: 0x095, 0x010: 0x095, 0x011: 0x096, 0x012: 0x096, 0x013: 0x096, 0x014: 0x097, 0x015: 0x097,
  0x016: 0x097, 0x017: 0x097, 0x018: 0x097, 0x019: 0x08d, 0x01a: 0x096, 0x01b: 0x097,
};
/** Entry bytes copied from the boss: the list pointer and its PRG bank; byte 2 ($0548,X) stays the T-800's. */
export const KEEP = (process.env.KEEP ?? "0,1,3").split(",").map(Number);
/** File offset of frame n's drawer entry. */
export const entryAt = (n: number) => 16 + 4 * 0x2000 + ((0x8807 + 4 * n) & 0x1fff);

/** The truck stop's map (§39): the walk drawn with stands, byte 2 (R2) = 7C so tiles 40-7F wrap into it. */
export const MAP2: Record<number, number> = {
  0x001: 0x097, 0x002: 0x08d, 0x003: 0x097, 0x004: 0x08d, 0x005: 0x097, 0x006: 0x08d, 0x007: 0x095,
  0x008: 0x097, 0x009: 0x08d, 0x00a: 0x097, 0x00b: 0x08d, 0x00c: 0x08d, 0x00d: 0x095, 0x00e: 0x095,
  0x00f: 0x095, 0x010: 0x095, 0x011: 0x096, 0x012: 0x096, 0x013: 0x096, 0x014: 0x097, 0x015: 0x097,
  0x016: 0x097, 0x017: 0x097, 0x018: 0x097, 0x019: 0x08d, 0x01a: 0x096, 0x01b: 0x097,
};

export function skinRom(): Uint8Array {
  const rom = romFile();
  if (process.env.SKIN === '2') {
    for (const [hero, boss] of Object.entries(MAP2)) {
      rom.copyWithin(entryAt(Number(hero)), entryAt(boss), entryAt(boss) + 4);
      rom[entryAt(Number(hero)) + 2] = 0x7c;
    }
    return rom;
  }
  for (const [hero, boss] of Object.entries(MAP)) for (const k of KEEP) rom[entryAt(Number(hero)) + k] = rom[entryAt(boss) + k];
  return rom;
}

if (import.meta.main ?? process.argv[1]?.endsWith('skin-try.ts')) {
  const frames = (process.argv[2] ?? '1530,1545,1607,1725,1803,2640').split(',').map(Number);
  const run = new Run(new Machine(skinRom()));
  const shots: Uint32Array[] = [];
  // HOLD=b5:7c,b6:7d holds RAM bytes every frame (a FCEUX RAM cheat).
  const hold = (process.env.HOLD ?? '').split(',').filter(Boolean).map((x) => x.split(':').map((h) => parseInt(h, 16)));
  for (const f of frames) { while (run.frame < f) { run.to(run.frame + 1); for (const [a, v] of hold) run.m.ram[a] = v; } shots.push(Uint32Array.from(run.m.ppu.pixels.subarray(0, WIDTH * 240))); }
  const cols = 3, rows = Math.ceil(shots.length / cols), W = 256, H = 240, out = new Uint32Array(cols * W * rows * H);
  shots.forEach((s, i) => {
    const ox = (i % cols) * W, oy = Math.floor(i / cols) * H;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[(oy + y) * cols * W + ox + x] = s[y * WIDTH + x];
  });
  writeFileSync('runs/skin-try.png', encodePng(out, cols * W, rows * H, 2));
  console.log('runs/skin-try.png', frames.join(' '));
}
