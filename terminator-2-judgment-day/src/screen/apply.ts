/**
 * Screen swap's last step (STATUS §40): tools/screen-swap.py's result.json → the tiles written into CHR ROM (the
 * cells' background tiles, the sprites' 8x8 or 8x16 tiles, each where its 1 KB slot lies in CHR ROM), a patched
 * .nes and an .ips, and the screen drawn again by the headless NES from the patched ROM (after.png), so what
 * is checked is the cartridge, not the converter's preview.
 *   node --experimental-strip-types --no-warnings src/screen/apply.ts <swap dir> <out name>   (Terminator 2's title)
 */
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../../libs/nes/src/png.ts';
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';
import { bgTile, render, spriteTiles, type Screen } from './screen.ts';
import { SCREENS, stillScreen } from './t2-screens.ts';
import { T2_TITLE_RECT } from './layout.ts';

interface Result { cells: { tile: number; pixels: number[][] }[]; sprites: { n: number; tile: number; h: number; pixels: number[][] }[] }
interface CanvasExtra { blank?: number[]; rect?: number[] }

/** An 8x8 tile's 16 bytes from its pixels (0-3). */
const encodeTile = (rows: number[][]) => {
  const b = new Uint8Array(16);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const v = rows[y][x];
    if (v & 1) b[y] |= 0x80 >> x;
    if (v & 2) b[y + 8] |= 0x80 >> x;
  }
  return b;
};

/**
 * Terminator 2's title palettes: one entry of the table at $D14D (fixed bank, $C000-$DFFF), $D1E9, 13 bytes — the
 * shared colour, then 3 colours for each of palettes 0-3 — loaded for the background ($0120) and the sprites
 * ($0130) alike, and by nothing else in the run (src/experiments/palette-loads.ts).
 */
export const T2_TITLE_PALETTE = 0xd1e9;

/** A palette slot's new colours (index 1-3) into the title's palette entry; slots s and s + 4 share the bytes. */
export function patchPalette(rom: Uint8Array, at: number, pal: [number, number[]][]) {
  const prg = rom[4] * 16384, fixedC000 = 16 + prg - 0x4000;
  const o = fixedC000 + (at - 0xc000);
  for (const [slot, cols] of pal) for (let k = 1; k < 4; k++) rom[o + 1 + (slot % 4) * 3 + (k - 1)] = cols[k];
  return o;
}

export function patch(sc: Screen, rom: Uint8Array, res: Result) {
  const out = rom.slice();
  const chrStart = 16 + rom[4] * 16384;
  const write = (chrAddr: number, bytes: Uint8Array) => out.set(bytes, chrStart + chrAddr);
  for (const c of res.cells) write(bgTile(sc, c.tile), encodeTile(c.pixels));
  for (const s of res.sprites) {
    const [top, bottom] = spriteTiles(sc, s.tile);
    write(top, encodeTile(s.pixels.slice(0, 8)));
    if (bottom !== undefined) write(bottom, encodeTile(s.pixels.slice(8, 16)));
  }
  return { rom: out, skipped: 0 };
}

/** IPS: the changed runs of bytes. */
export function ips(a: Uint8Array, b: Uint8Array) {
  const parts: number[] = [...Buffer.from('PATCH')];
  for (let i = 0; i < b.length;) {
    if (a[i] === b[i]) { i++; continue; }
    let j = i; while (j < b.length && j - i < 0xffff && (a[j] !== b[j] || (j + 1 < b.length && a[j + 1] !== b[j + 1]))) j++;
    parts.push((i >> 16) & 255, (i >> 8) & 255, i & 255, ((j - i) >> 8) & 255, (j - i) & 255, ...b.subarray(i, j));
    i = j;
  }
  parts.push(...Buffer.from('EOF'));
  return Uint8Array.from(parts);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = resolve(process.argv[2] ?? 'runs/title-swap');
  const name = process.argv[3] ?? 'title-swap';
  const res = JSON.parse(readFileSync(resolve(dir, 'result.json'), 'utf8')) as Result;
  const opt = (() => { try { return JSON.parse(readFileSync(resolve(dir, 'options.json'), 'utf8')) as { screen?: string; pal: [number, number[]][] }; } catch { return { pal: [] as [number, number[]][] }; } })();
  const still = SCREENS[opt.screen ?? 'title'];
  const sc = stillScreen(still);
  // BASE=<a .nes already patched> to put this screen on top of another (the IPS is always against the game's own).
  const rom = process.env.BASE ? new Uint8Array(readFileSync(process.env.BASE)) : romFile();
  const { rom: patched, skipped } = patch(sc, rom, res);
  // A new layout: the head's rectangle's bytes, and the picture's sprites outside the block blanked.
  const extra = JSON.parse(readFileSync(resolve(dir, 'canvas.json'), 'utf8')) as CanvasExtra;
  if (extra.rect) patched.set(extra.rect, still.rect.rom);
  const chrStart = 16 + rom[4] * 16384;
  for (const n of extra.blank ?? []) for (const a of spriteTiles(sc, sc.oam[n * 4 + 1])) patched.fill(0, chrStart + a, chrStart + a + 16);
  // The palettes the canvas was made with (export-canvas.ts --pal), into the title's palette entry.
  if (opt.pal.length) {
    if (still.name !== 'title') throw new Error('palettes: only the title\'s table entry is known');
    const o = patchPalette(patched, T2_TITLE_PALETTE, opt.pal);
    console.log(`palette entry at ROM ${o.toString(16)}: ${Array.from(patched.subarray(o, o + 13), (v) => v.toString(16).padStart(2, '0')).join(' ')}`);
  }
  mkdirSync('out', { recursive: true });
  writeFileSync(`out/${name}.nes`, patched);
  const p = ips(romFile(), patched);
  writeFileSync(`out/${name}.ips`, p);
  // The cartridge's own check: the title drawn by the headless NES from the patched ROM.
  const after = stillScreen(still, new Machine(patched));
  writeFileSync(resolve(dir, 'after.png'), encodePng(render(after), 256, 240, 2));
  const game = romFile();
  let diff = 0; for (let i = 0; i < game.length; i++) if (game[i] !== patched[i]) diff++;
  console.log(`out/${name}.nes, out/${name}.ips (${p.length} bytes; ${diff} ROM bytes changed); ${res.cells.length} cells, ${res.sprites.length - skipped} sprites written${skipped ? `, ${skipped} skipped (shared table)` : ''}; ${dir}/after.png`);
}
