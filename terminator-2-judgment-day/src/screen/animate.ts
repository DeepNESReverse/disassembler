/**
 * An animated still screen (STATUS §40: the title's smoke). Frames made elsewhere (tools/smoke-frames.py: each a
 * 256 x 240 picture in NES colours, with the palette of every 16 x 16 block) are put on the screen's one layout —
 * the cells any frame paints have tiles of their own (build-edits.ts gives them, the coverage taken over all the
 * frames) — and each frame is converted with its blocks' palettes: the tiles' patterns per frame, and the whole
 * attribute table per frame. The boss script plays them: the tiles that change written into CHR between frames,
 * the attribute bytes sent by the NMI in place of its palette upload (see fceux/boss-skin.lua, title-anim.ts).
 * Out: runs/edit-<screen>/anim.json — { addrs (file offsets of the tiles that change), frames [{ pat (16 bytes
 * per addr, hex), attr (64 bytes, hex) }], timeline [[frame, hold]], palette1 }.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { exportCanvas } from './export-canvas.ts';
import type { Area } from './layout.ts';
import { bgTile, spriteTiles, type Screen } from './screen.ts';

export interface Frames { frames: { png: string; attrs: number[][] }[]; timeline: [number, number][]; cloudPalette: number[] | null; once?: boolean }

/** A frame's attribute table: the screen's, with the blocks the frame marks put in their palettes. */
export function frameAttrs(base: number[], attrs: number[][]): number[] {
  const at = base.slice(960, 1024);
  for (let by = 0; by < 15; by++) for (let bx = 0; bx < 16; bx++) {
    const p = attrs[by][bx];
    if (!p) continue;
    const i = (by >> 1) * 8 + (bx >> 1), sh = ((by & 1) << 2) | ((bx & 1) << 1);
    at[i] = (at[i] & ~(3 << sh)) | (p << sh);
  }
  return at;
}

const encode = (rows: number[][]) => {
  const b: number[] = new Array(16).fill(0);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = rows[y][x]; if (v & 1) b[y] |= 0x80 >> x; if (v & 2) b[y + 8] |= 0x80 >> x; }
  return b;
};
const hex = (b: number[]) => b.map((v) => v.toString(16).padStart(2, '0').toUpperCase()).join('');

/**
 * Converts every frame on the laid-out screen `sc` (its nametable final: tile numbers, the rectangle's bytes)
 * and writes anim.json. `bg`: the picture's palettes (frames add the cloud's, 1). `twins`: seam tiles a split
 * screen also keeps in its low banks.
 */
export function animate(name: string, sc: Screen, rom: Uint8Array, framesPath: string, dir: string, opts: { bg: number[]; sp: number[]; blank: number[]; inside?: number[]; areas: Area[]; bytes: number[]; twins: number[]; original: Screen }, log: (s: string) => void) {
  const fr = JSON.parse(readFileSync(framesPath, 'utf8')) as Frames;
  const chrStart = 16 + rom[4] * 16384;
  const palette = sc.palette.slice();
  // The cloud's palette (the title's smoke) into slot 1 (the background's and the sprites': one entry loads both).
  if (fr.cloudPalette) for (let k = 1; k < 4; k++) { palette[4 + k] = fr.cloudPalette[k]; palette[20 + k] = fr.cloudPalette[k]; }
  const bgs = fr.cloudPalette ? [0, 1] : opts.bg;
  const per: Map<number, string>[] = [];
  const attrs: number[][] = [];
  fr.frames.forEach((f, n) => {
    const at = frameAttrs(sc.nametable, f.attrs);
    const nt = sc.nametable.slice(); nt.splice(960, 64, ...at);
    const s = { ...sc, nametable: nt, palette };
    const d = resolve(dir, `anim-${String(n).padStart(2, '0')}`);
    mkdirSync(d, { recursive: true });
    exportCanvas(s, bgs, opts.sp, d, { screen: s, bytes: opts.bytes, blank: opts.blank, inside: opts.inside ?? [], free: 0 }, opts.original, false, opts.areas);
    writeFileSync(resolve(d, 'options.json'), JSON.stringify({ screen: name, bg: bgs, sp: opts.sp, pal: [] }));
    execFileSync('python3', ['tools/screen-swap.py', '--canvas', resolve(d, 'canvas.json'), '--photo', f.png, '--parts', '0,0,256,240>0,0,256,240',
      '--match', 'rgb', '--dither', 'none', '--black', '5', '--out', d], { stdio: ['ignore', 'ignore', 'inherit'] });
    const res = JSON.parse(readFileSync(resolve(d, 'result.json'), 'utf8')) as { cells: { tile: number; pixels: number[][] }[] };
    const m = new Map<number, string>();
    for (const c of res.cells) {
      const p = hex(encode(c.pixels));
      m.set(chrStart + bgTile(s, c.tile), p);
      if (opts.twins.includes(c.tile)) m.set(chrStart + bgTile(s, c.tile + 256), p);
    }
    // (the skin's sprites too, drawn from each frame: their tiles change with it)
    for (const sp of (res as { sprites?: { tile: number; pixels: number[][] }[] }).sprites ?? []) {
      const [top, bottom] = spriteTiles(s, sp.tile);
      m.set(chrStart + top, hex(encode(sp.pixels.slice(0, 8))));
      if (bottom !== undefined) m.set(chrStart + bottom, hex(encode(sp.pixels.slice(8, 16))));
    }
    per.push(m);
    attrs.push(at);
    mkdirSync('out/screens', { recursive: true });
    copyFileSync(resolve(d, 'preview.png'), `out/screens/${name}-anim-${String(n).padStart(2, '0')}.png`);
  });
  // The tiles that change: any whose pattern is not the same in every frame.
  const all = new Set<number>(); for (const m of per) for (const a of m.keys()) all.add(a);
  const addrs = [...all].filter((a) => new Set(per.map((m) => m.get(a) ?? '')).size > 1).sort((x, y) => x - y);
  const frames = per.map((m, n) => ({ pat: addrs.map((a) => m.get(a) ?? hex(Array.from(rom.subarray(a, a + 16)))).join(''), attr: hex(attrs[n]) }));
  const out = { addrs, frames, timeline: fr.timeline, palette1: fr.cloudPalette, once: !!fr.once };
  writeFileSync(resolve(dir, 'anim.json'), JSON.stringify(out));
  log(`animation: ${fr.frames.length} frames, ${addrs.length} tiles change, ${new Set(attrs.map(hex)).size} attribute tables`);
  return out;
}
