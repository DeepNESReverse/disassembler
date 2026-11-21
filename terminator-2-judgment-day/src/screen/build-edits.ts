/**
 * Screen swap from the editor (STATUS §40): each screen's saved edit (art/edits/<screen>.json — where the photo
 * lies, cropped, scaled and faded, drawn by the editor into art/edits/<screen>-layer.png at 4x the NES's size,
 * and the head's area) made into the cartridge, one screen on top of the other:
 *   attributes (the title: its colour script's runs inside the area taken off, so the robot's half is red too)
 *   → the screen captured from that ROM → the area's cells: own tiles kept, blank and shared ones given free tile
 *   numbers, the rest blanked → tools/screen-swap.py over the layer → tiles, rectangle, sprites into the ROM
 *   → the screen drawn again from the patched ROM (the cartridge's own check).
 * Out: out/t2-boss-screens.nes/.ips, out/screens/<screen>-after.png.
 *   node --experimental-strip-types --no-warnings src/screen/build-edits.ts
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../../libs/nes/src/png.ts';
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';
import { ips, patch, patchPalette } from './apply.ts';
import { writeLuaScreens } from './lua-screens.ts';
import { writeSubtitle } from './title-text.ts';
import { animate, type Frames } from './animate.ts';
import { canvasOf } from './canvas.ts';
import { exportCanvas } from './export-canvas.ts';
import type { Area } from './layout.ts';
import { attrOf, bgTile, render, spriteTiles, type Screen } from './screen.ts';
import { NES_RGB } from '../../libs/nes/src/palette.ts';
import { hookAttrOnce, hookHideSprites } from './title-anim.ts';
import { onOf, SCREENS, stillFrame, stillScreen } from './t2-screens.ts';

/** One piece of a photo on the screen: where it lies (the layer PNG is what counts) and the area it repaints. */
export interface Piece {
  /** The photo (art/…), and where its cropped piece lies on the screen. */
  photo: string;
  crop: { l: number; t: number; r: number; b: number };
  x: number; y: number; scale: number;
  /** Degrees, clockwise, round the piece's centre. */
  rotate?: number;
  feather: { l: number; t: number; r: number; b: number };
  brightness: number; contrast: number;
  /** The part of the screen this piece repaints (pixels; x1, y1 not included). */
  area: Area;
}

/** A screen's edit: its pieces (the head, the hand…), each in its own area, drawn by the editor into one layer. */
export interface Edit {
  pieces: Piece[];
  /** Photo pixels darker than this are plain black (no dots round a dark background). */
  black?: number;
  /** The picture is pixel art in the screen's colours already: each pixel to the nearest colour, no dithering. */
  pixelArt?: boolean;
  /** Boxes where the photo counts as black ("x0,y0,x1,y1;…"). */
  erase?: string;
  /**
   * The colour zones (16 x 16 blocks' palettes) taken from the picture, not the game's: each block of the areas
   * the palette whose colours its pixels are more of. The game draws its own when the screen comes; the boss script
   * sends these over them through the NMI (title-anim.ts) — so the picture need not keep to the old zones.
   */
  zones?: boolean;
  /** An animation over the screen (frames.json from tools/smoke-frames.py: the title's smoke). */
  animation?: string;
  /** The screen's palettes given new colours (NES colour numbers, indexes 1-3; 0 is the shared black). */
  palettes?: Record<string, [number, number, number]>;
}

interface Recipe {
  bg: number[]; sp: number[]; fillPalettes: number[];
  /** Free tile numbers: a file (checked over the whole run: src/experiments/chr-tile-use.ts) or 'screen' (those
   *  the screen itself does not use — the title's banks are the title's alone). */
  free: string;
  /** The title's colour script ($B83E in bank 13): runs of `81 col row 88 n 00` painting palette 2. */
  attrRuns?: { at: number; count: number };
  /** The screen's palette entry in the fixed bank (13 bytes: black, then 3 colours for each of palettes 0-3),
   *  loaded for the background and the sprites alike (src/experiments/palette-loads.ts) — by this screen only. */
  palette: number;
  /** Rows whose R1 is another's (the bike: the text's banks on lines 32-96): their cells take tiles 00-7F only. */
  halfRows?: [number, number];
  /**
   * The old picture's sprites hidden as they go up (their Y set off the screen before the NMI's OAM DMA, $C0DD),
   * not blanked in CHR — their banks may be others' (the bike's face sprites).
   */
  hideOwn?: boolean;
  /**
   * Skin drawn the game's way (the bike: its face and hands were sprites over the greys): a block goes to this
   * palette only when it is nearly all skin (`share` of its pixels), and the skin left in the grey blocks becomes
   * 8 x 8 sprites of it — the old picture's own sprites moved there (their slots, their tiles repainted), at most 8
   * on a line; the script puts them in the OAM before its DMA, the rest of the old ones hidden.
   */
  skinSprites?: { palette: number; share: number; box?: Area; minGrey?: number; mix?: { box: Area; min: number }[] };
  /** With hideOwn: the old sprites not moved over the skin blanked in CHR as well (their tiles are this screen's). */
  blankOwn?: boolean;
  /** Anything else of the screen redrawn in the ROM first (the title's subtitle: "HANGOVER DAY"). */
  extra?: (rom: Uint8Array) => void;
  convert: string[];
}

// In build order: the bike first — its picture lies in the banks the title and the hand lend themselves, so its
// bytes are the base they give back; the ending's too (banks $5E/$5F, the title's lent).
const RECIPES: Record<string, Recipe> = {
  bike: {
    bg: [0, 3], sp: [3], fillPalettes: [0, 3], free: 'screen', palette: 0, halfRows: [8, 14], hideOwn: true,
    skinSprites: { palette: 3, share: 0.85 },
    // (rows 8-13: the game gives R1 back on line 97 here, so row 12's first line is still the text's — and in
    // FCEUX a few lines later still: the hair's top-left in row 13 came out black there; a row to spare)
    convert: ['--match', 'luma', '--fit-ramp', '4'],
  },
  // The ending (§57): only the head's area repainted from art/final.png (ChatGPT's whole picture redrawn, the boss's
  // face and long hair); free numbers those the picture never puts in its nametable over all its frames (the
  // chain's upper links in rows 28-29 included: src/experiments/ending-free.ts).
  // The story's robot → art/corral.png, the bar's sign (§60): rows 12-22 are the mission screens' too, where R1 is
  // the font — tiles 00-7F only there; the robot's eyes and skull top (sprites, palettes 0 and 2) hidden.
  story: {
    bg: [0], sp: [0, 2], fillPalettes: [0], free: 'screen', palette: 0, halfRows: [12, 23], hideOwn: true,
    convert: ['--match', 'luma', '--fit-ramp', '4'],
  },
  ending: {
    bg: [0], sp: [], fillPalettes: [0], free: 'runs/ending-free.json', palette: 0,
    convert: ['--match', 'rgb', '--dither', 'none'],
  },
  title: {
    bg: [0], sp: [1, 2], fillPalettes: [0], free: 'screen', palette: 0xd1e9, extra: writeSubtitle, attrRuns: { at: 16 + 13 * 0x2000 + (0xb840 - 0xa000), count: 10 },
    convert: ['--match', 'luma', '--fit-ramp', '4'],
  },
  hand: {
    bg: [0, 3], sp: [2], fillPalettes: [3], free: 'runs/hand-free.json', palette: 0xd314,
    // The wrist (the user: the hand's red on the sleeve, every step): its blocks grey wherever the sleeve is (12
    // pixels of it), and the fist's skin in them red sprites over it — the old picture's sprites moved there (the
    // head's are the same: hidden on it). The wrist is the same in every frame of the finger.
    // The jacket under the hair the same (the user: the lapels came out the hair's red): there the blocks keep their
    // palettes, and a cell with 3+ pixels of the other one gets a sprite of it — grey over the hair's blocks, red
    // over the jacket's (`mix`: either way, by the two palettes alone).
    hideOwn: true, blankOwn: true,
    skinSprites: { palette: 3, share: 0, box: { x0: 32, y0: 64, x1: 80, y1: 96 }, minGrey: 12, mix: [{ box: { x0: 32, y0: 64, x1: 80, y1: 96 }, min: 8 }, { box: { x0: 80, y0: 96, x1: 224, y1: 168 }, min: 3 }] },
    convert: ['--match', 'luma', '--fit-ramp', '8', '--fit-palettes', '3', '--gamma', '1.3', '--blank-palettes', '0'],
  },
};
export const EDITABLE = Object.keys(RECIPES);

/** The palettes the photo is painted with (the areas' cells of these get its tiles). */
export const paintPalettes = (name: string) => RECIPES[name].fillPalettes;

/** A screen's palettes as the game has them: [palette][colour 1-3] from its entry in the fixed bank. */
export function gamePalettes(name: string, rom: Uint8Array): number[][] {
  const o = 16 + rom[4] * 16384 - 0x4000 + (RECIPES[name].palette - 0xc000);
  return [0, 1, 2, 3].map((s) => [1, 2, 3].map((k) => rom[o + 1 + s * 3 + k - 1]));
}

/**
 * The title's colour runs inside the area taken off (palette 0 is what the screen is cleared to): a run covering
 * cells the area holds is cut to what is left of it — or, all inside, moved to the black top-left corner.
 * Attributes go by 16 x 16, so the area's columns count in pairs.
 */
function cutAttrRuns(rom: Uint8Array, at: number, count: number, area: Area, rect: { row: number; h: number }, log: (s: string) => void) {
  // (a run paints a pair of rows; one of them below the picture's rectangle is empty and does not count)
  const c0 = Math.ceil(area.x0 / 16) * 2, c1 = Math.floor(area.x1 / 16) * 2, r0 = area.y0 / 8;
  const r1 = area.y1 / 8 >= rect.row + rect.h ? 30 : area.y1 / 8;
  for (let i = 0; i < count; i++) {
    const o = at + i * 6;
    if (rom[o] !== 0x81 || rom[o + 3] !== 0x88) { log(`colour run ${i}: not 81 … 88 at ${o.toString(16)}, left`); continue; }
    const col = rom[o + 1], row = rom[o + 2], n = rom[o + 4];
    if (row < r0 || row + 2 > r1) continue;
    const a = Math.max(col, c0), b = Math.min(col + n, c1);
    if (a >= b) continue;
    if (a <= col && b >= col + n) { rom[o + 1] = 0; rom[o + 2] = 0; rom[o + 4] = 1; log(`colour run row ${row} cols ${col}-${col + n - 1}: all red now`); }
    else if (a <= col) { rom[o + 1] = b; rom[o + 4] = col + n - b; log(`colour run row ${row}: cols ${col}-${b - 1} red now`); }
    else if (b >= col + n) { rom[o + 4] = a - col; log(`colour run row ${row}: cols ${a}-${col + n - 1} red now`); }
    else log(`colour run row ${row} cols ${col}-${col + n - 1}: the area is inside it, left blue`);
  }
}

/**
 * The attribute table a picture wants: every 16 x 16 block touching the areas (and above the screen's text rows,
 * y 176 on) given, of the picture's palettes, the one whose colours (1-3) more of its pixels are nearest to.
 */
function pictureZones(layers: string[], sc: Screen, rect: { col: number; row: number; w: number; h: number }, areas: Area[], bg: number[], skin?: { palette: number; share: number }): number[] {
  const code = `import sys,json
from PIL import Image
pals=json.loads(sys.argv[1]); out=[[[0]*len(pals) for bx in range(16)] for by in range(15)]
for f in sys.argv[2:]:
  im=Image.open(f).convert('RGB').resize((256,240),Image.LANCZOS); px=im.load()
  for by in range(15):
    for bx in range(16):
      n=out[by][bx]
      for y in range(by*16,by*16+16):
        for x in range(bx*16,bx*16+16):
          p=px[x,y]
          # (black does not count, nor pure white: a white highlight on a face is no reason for a grey block)
          if max(p)<24 or min(p)>230: continue
          best=min(range(len(pals)), key=lambda k: min(sum((a-b)**2 for a,b in zip(p,c)) for c in pals[k]))
          n[best]+=1
print(json.dumps(out))`;
  const pals = bg.map((p) => [1, 2, 3].map((k) => { const c = NES_RGB[sc.palette[p * 4 + k] & 0x3f]; return [(c >> 16) & 255, (c >> 8) & 255, c & 255]; }));
  const counts = JSON.parse(execFileSync('python3', ['-c', code, JSON.stringify(pals), ...layers], { encoding: 'utf8' })) as number[][][];
  const at = sc.nametable.slice(960, 1024);
  for (let by = 0; by < 15; by++) for (let bx = 0; bx < 16; bx++) {
    const x0 = bx * 16, y0 = by * 16;
    if (y0 + 16 > 176 || x0 + 16 <= rect.col * 8 || x0 >= (rect.col + rect.w) * 8 || y0 + 16 <= rect.row * 8 || y0 >= (rect.row + rect.h) * 8) continue;
    if (!areas.some((a) => x0 < a.x1 && x0 + 16 > a.x0 && y0 < a.y1 && y0 + 16 > a.y0)) continue;
    const n = counts[by][bx];
    if (n.every((v) => v === 0)) continue;
    let p = bg[n.indexOf(Math.max(...n))];
    // (skin by sprites: a block takes the skin's palette only when it is nearly all skin — or, with a box, inside
    // it: when the rest is less than minGrey pixels)
    if (skin && p === skin.palette) {
      const total = n.reduce((x, y) => x + y, 0), grey = total - n[bg.indexOf(skin.palette)];
      const b = skin.box, inBox = !b || (x0 < b.x1 && x0 + 16 > b.x0 && y0 < b.y1 && y0 + 16 > b.y0);
      if (inBox && (b ? grey >= (skin.minGrey ?? 1) : n[bg.indexOf(skin.palette)] < skin.share * total)) p = bg.find((q) => q !== skin.palette)!;
    }
    const i = (by >> 1) * 8 + (bx >> 1), sh = ((by & 1) << 2) | ((bx & 1) << 1);
    at[i] = (at[i] & ~(3 << sh)) | (p << sh);
  }
  return at;
}

/**
 * The skin the grey blocks hold, as sprites: the 8 x 8 cells (on the screen's grid) of the areas whose block is
 * not the skin's palette and whose layer pixels are nearest a skin colour, most first, at most 8 in a row of cells
 * (a scanline's limit) and as many as the old sprites' slots with a tile of their own — each such slot moved there
 * (palette `skin`, in front, no flip). Returns the OAM with them, the slots used and the placements.
 */
function skinSprites(layer: string, sc: Screen, areas: Area[], skin: number, slots: number[]) {
  const code = `import sys,json
from PIL import Image
im=Image.open(sys.argv[1]).convert('RGB').resize((256,240),Image.LANCZOS); px=im.load()
skin=json.loads(sys.argv[2]); other=json.loads(sys.argv[3]); att=json.loads(sys.argv[4]); sp=int(sys.argv[5]); areas=json.loads(sys.argv[6])
d=lambda p,c: sum((a-b)**2 for a,b in zip(p,c))
out=[]
for ty in range(30):
  for tx in range(32):
    x0,y0=tx*8,ty*8
    if not any(x0>=a[0] and x0+8<=a[2] and y0>=a[1] and y0+8<=a[3] for a in areas): continue
    a=att[(ty>>2)*8+(tx>>2)]; pal=(a>>(((ty&2)<<1)|(tx&2)))&3
    if pal==sp: continue
    n=0
    for y in range(y0,y0+8):
      for x in range(x0,x0+8):
        p=px[x,y]
        if max(p)<24: continue
        if min(d(p,c) for c in skin) < min(d(p,c) for c in other): n+=1
    if n>=8: out.append([n,tx,ty])   # (fewer: stray reddish pixels — a sprite on the headlight)
out.sort(reverse=True); print(json.dumps(out))`;
  const col = (i: number) => { const c = NES_RGB[sc.palette[i] & 0x3f]; return [(c >> 16) & 255, (c >> 8) & 255, c & 255]; };
  const skinCols = [1, 2, 3].map((k) => col(16 + skin * 4 + k));
  const other = [0, 1, 2, 3].filter((p) => p !== skin).flatMap((p) => [1, 2, 3].map((k) => col(p * 4 + k)));
  const cells = JSON.parse(execFileSync('python3', ['-c', code, layer, JSON.stringify(skinCols), JSON.stringify(other), JSON.stringify(sc.nametable.slice(960)), String(skin), JSON.stringify(areas.map((a) => [a.x0, a.y0, a.x1, a.y1]))], { encoding: 'utf8' })) as [number, number, number][];
  // Slots with a tile of their own (one pattern per sprite).
  const free: { n: number; tile: number }[] = [], seen = new Set<number>();
  for (const n of slots) { const t = sc.oam[n * 4 + 1]; if (!seen.has(t)) { seen.add(t); free.push({ n, tile: t }); } }
  const oam = sc.oam.slice(), perRow = new Map<number, number>(), used: number[] = [], placed: { y: number; tile: number; attr: number; x: number }[] = [];
  for (const n of slots) oam[n * 4] = 0xf8;
  for (const [, tx, ty] of cells) {
    if (!free.length) break;
    if ((perRow.get(ty) ?? 0) >= 8) continue;
    const { n, tile } = free.shift()!;
    perRow.set(ty, (perRow.get(ty) ?? 0) + 1);
    oam[n * 4] = ty * 8 - 1; oam[n * 4 + 1] = tile; oam[n * 4 + 2] = skin; oam[n * 4 + 3] = tx * 8;
    used.push(n); placed.push({ y: ty * 8 - 1, tile, attr: skin, x: tx * 8 });
  }
  return { oam, used, placed, cells: cells.length };
}

/**
 * Two palettes in one block (the hand: the hair's red over the jacket's greys, the fist over the sleeve): in each box
 * every cell of a block of one of the picture's two palettes (`bg`) whose layer pixels are nearer the other's colours
 * — `min` of them or more — gets a sprite of that other palette (sprite palettes = background ones here), the old
 * picture's sprites moved there as skinSprites does: most such pixels first, at most 8 in a row of cells.
 */
function mixSprites(layers: string[], sc: Screen, bg: number[], boxes: { box: Area; min: number }[], slots: number[]) {
  // (an animated screen: every frame's layer — a cell gets its sprite if any frame wants one there, the most
  // pixels any frame has; §57: the finger's frames put skin in the wrist's grey blocks the fist leaves empty)
  const code = `import sys,json
from PIL import Image
pals=json.loads(sys.argv[2]); att=json.loads(sys.argv[3]); boxes=json.loads(sys.argv[4])
d=lambda p,c: sum((a-b)**2 for a,b in zip(p,c))
best={}
for path in json.loads(sys.argv[1]):
 im=Image.open(path).convert('RGB').resize((256,240),Image.LANCZOS); px=im.load()
 for ty in range(30):
  for tx in range(32):
    x0,y0=tx*8,ty*8
    b=[m for (bx0,by0,bx1,by1,m) in boxes if x0>=bx0 and x0+8<=bx1 and y0>=by0 and y0+8<=by1]
    if not b: continue
    a=att[(ty>>2)*8+(tx>>2)]; pal=(a>>(((ty&2)<<1)|(tx&2)))&3
    if str(pal) not in pals: continue
    q=[k for k in pals if k!=str(pal)][0]
    n=0
    for y in range(y0,y0+8):
      for x in range(x0,x0+8):
        p=px[x,y]
        if max(p)<24: continue
        if min(d(p,c) for c in pals[q]) < min(d(p,c) for c in pals[str(pal)]): n+=1
    if n>=b[0] and n>best.get((tx,ty,int(q)),0): best[(tx,ty,int(q))]=n
out=sorted([[n,tx,ty,q] for (tx,ty,q),n in best.items()],reverse=True); print(json.dumps(out))`;
  const col = (i: number) => { const c = NES_RGB[sc.palette[i] & 0x3f]; return [(c >> 16) & 255, (c >> 8) & 255, c & 255]; };
  const pals = Object.fromEntries(bg.map((p) => [String(p), [1, 2, 3].map((k) => col(p * 4 + k))]));
  const cells = JSON.parse(execFileSync('python3', ['-c', code, JSON.stringify(layers), JSON.stringify(pals), JSON.stringify(sc.nametable.slice(960)), JSON.stringify(boxes.map((b) => [b.box.x0, b.box.y0, b.box.x1, b.box.y1, b.min]))], { encoding: 'utf8' })) as [number, number, number, number][];
  const free: { n: number; tile: number }[] = [], seen = new Set<number>();
  for (const n of slots) { const t = sc.oam[n * 4 + 1]; if (!seen.has(t)) { seen.add(t); free.push({ n, tile: t }); } }
  const oam = sc.oam.slice(), perRow = new Map<number, number>(), used: number[] = [], placed: { y: number; tile: number; attr: number; x: number }[] = [];
  for (const n of slots) oam[n * 4] = 0xf8;
  for (const [, tx, ty, q] of cells) {
    if (!free.length) break;
    if ((perRow.get(ty) ?? 0) >= 8) continue;
    const { n, tile } = free.shift()!;
    perRow.set(ty, (perRow.get(ty) ?? 0) + 1);
    oam[n * 4] = ty * 8 - 1; oam[n * 4 + 1] = tile; oam[n * 4 + 2] = q; oam[n * 4 + 3] = tx * 8;
    used.push(n); placed.push({ y: ty * 8 - 1, tile, attr: q, x: tx * 8 });
  }
  return { oam, used, placed, cells: cells.length };
}

/** How much of each 8x8 cell the layer covers (pixels brighter than `black` at the NES's size), most first. */
function coverage(layer: string, black: number): [number, number][] {
  const code = `import sys,json
from PIL import Image
im=Image.open(sys.argv[1]).convert('L').resize((256,240),Image.LANCZOS); px=im.load(); t=float(sys.argv[2]); out=[]
for ty in range(30):
  for tx in range(32):
    n=sum(1 for y in range(8) for x in range(8) if px[tx*8+x,ty*8+y]>t)
    if n: out.append((n,tx,ty))
out.sort(reverse=True); print(json.dumps([[tx,ty] for n,tx,ty in out]))`;
  return JSON.parse(execFileSync('python3', ['-c', code, layer, String(black)], { encoding: 'utf8' }));
}

/**
 * The area laid out anew: its cells (of the picture's palettes) cleared; the tiles only they used freed, with the
 * recipe's free ones (a list checked over the whole run, or 'screen': what the screen does not draw — the old
 * face's blanked sprites' tiles included); then the cells the photo covers given those tiles, most covered first.
 * A split screen (Screen.low) has two pools: rows above the switch take the top banks' numbers (1-255), rows from
 * `low.fromRow` on the low banks' (256-511); the row the switch lands in takes top numbers whose low twin is free
 * too, and every tile of it — and every cell the photo does not paint from there down (black, the rest of the
 * screen) — is copied into the low banks (`twins`), so either bank draws it the same.
 */
function areaLayout(sc: Screen, rect: { col: number; row: number; w: number; h: number }, areas: Area[], bg: number[], blank: number[], freeFrom: string, cover: [number, number][], halfRows?: [number, number]) {
  const nt = sc.nametable.slice();
  const lowRow = sc.low?.fromRow ?? 99, seam = lowRow - 1, lowEnd = sc.low?.toRow ?? 30;
  const inArea = (tx: number, ty: number) => tx >= rect.col && tx < rect.col + rect.w && ty >= rect.row && ty < rect.row + rect.h
    && areas.some((a) => tx * 8 >= a.x0 && tx * 8 + 8 <= a.x1 && ty * 8 >= a.y0 && ty * 8 + 8 <= a.y1) && bg.includes(attrOf(nt, tx, ty));
  const old = new Set<number>();
  for (let ty = 0; ty < 30; ty++) for (let tx = 0; tx < 32; tx++) if (inArea(tx, ty)) { old.add(nt[ty * 32 + tx]); nt[ty * 32 + tx] = ty >= lowRow && ty < lowEnd ? 256 : 0; }
  // What the screen still draws (by place in CHR): every cell left, every sprite that stays; from the seam down a
  // cell's top tile has its low twin too.
  const used = new Set<number>([bgTile(sc, 0)]);
  for (let i = 0; i < 960; i++) { used.add(bgTile(sc, nt[i])); if (sc.low && (i >> 5) >= seam && (i >> 5) < lowEnd) { used.add(bgTile(sc, nt[i] & 255)); used.add(bgTile(sc, (nt[i] & 255) + 256)); } }
  for (let n = 0; n < 64; n++) if (sc.oam[n * 4] < 0xef && !blank.includes(n)) for (const a of spriteTiles(sc, sc.oam[n * 4 + 1])) used.add(a);
  const pool: number[] = [], taken = new Set<number>();
  const offer = (t: number) => { const a = bgTile(sc, t); if ((t & 255) > 0 && !used.has(a) && !taken.has(a)) { pool.push(t); taken.add(a); } };
  let freed = 0;
  // (an old cell below the switch has its low number: its tile is the top one of number & 255 all the same)
  for (const t of old) { const before = pool.length; offer(t & 255); freed += pool.length - before; }
  if (freeFrom === 'screen') for (let t = 1; t < 256; t++) offer(t);
  else for (const t of JSON.parse(readFileSync(freeFrom, 'utf8')) as number[]) offer(t);
  const lowPool: number[] = [];
  if (sc.low) for (let t = 257; t < 512; t++) { const a = bgTile(sc, t); if (!used.has(a) && !taken.has(a)) lowPool.push(t); }
  const wanted = cover.filter(([tx, ty]) => inArea(tx, ty));
  let given = 0;
  const rest: [number, number][] = [], twins = new Set<number>();
  for (const [tx, ty] of wanted) {
    let t: number | undefined;
    if (ty >= lowRow && ty < lowEnd) {
      t = lowPool.shift();
      // None left: a top number whose low twin is the very same tile (a bank both halves share: R1 kept) serves.
      if (t === undefined) { const k = pool.findIndex((p) => bgTile(sc, p + 256) === bgTile(sc, p)); if (k >= 0) t = pool.splice(k, 1)[0] + 256; }
    }
    else if (ty === seam && sc.low) {
      // A top number whose low twin is free as well (the twin then leaves the low pool).
      // (or one whose low twin is the very same tile: a bank both halves share — nothing to copy)
      const k = pool.findIndex((p) => lowPool.includes(p + 256) || bgTile(sc, p + 256) === bgTile(sc, p));
      if (k >= 0) {
        t = pool.splice(k, 1)[0];
        if (bgTile(sc, t + 256) !== bgTile(sc, t)) { lowPool.splice(lowPool.indexOf(t + 256), 1); twins.add(t); }
      }
    } else if (halfRows && ty >= halfRows[0] && ty < halfRows[1]) {
      const k = pool.findIndex((p) => p < 0x80);
      if (k >= 0) t = pool.splice(k, 1)[0];
    } else if (halfRows) {
      // (the other rows take 80-FF first: 00-7F are all the half rows can have — the bike's head lost cells
      // when the bike below took them first)
      let k = pool.findIndex((p) => p >= 0x80);
      if (k < 0) k = pool.length ? 0 : -1;
      if (k >= 0) t = pool.splice(k, 1)[0];
    } else t = pool.shift();
    if (t === undefined) { rest.push([tx, ty]); continue; }
    nt[ty * 32 + tx] = t; given++;
  }
  // From the seam down, every cell the photo does not paint keeps the game's top tile: its twin goes low too.
  if (sc.low) for (let i = seam * 32; i < lowEnd * 32; i++) if (!wanted.some(([tx, ty]) => ty * 32 + tx === i && nt[i] !== 0 && nt[i] !== 256)) twins.add(nt[i] & 255);
  const bytes: number[] = [];
  for (let ty = rect.row; ty < rect.row + rect.h; ty++) for (let tx = rect.col; tx < rect.col + rect.w; tx++) bytes.push(nt[ty * 32 + tx] & 255);
  return { screen: { ...sc, nametable: nt }, bytes, given, wanted: wanted.length, rest, pool: pool.length + given + lowPool.length, freed, twins: [...twins] };
}

/** An edit as saved; one made before pieces (its photo's fields at the top) read as one piece. */
export function asEdit(e: Record<string, unknown>): Edit {
  if (e.pieces) return e as unknown as Edit;
  const { black, erase, ...piece } = e;
  return { pieces: [piece as unknown as Piece], black: black as number, erase: erase as string };
}
export const readEdit = (name: string) => asEdit(JSON.parse(readFileSync(`art/edits/${name}.json`, 'utf8')));

/** How a screen is captured from a ROM (the editor's preview keeps them: the emulator is the slow part). */
export type Capture = (still: (typeof SCREENS)[string], rom: Uint8Array) => Screen;
const emulate: Capture = (still, rom) => stillScreen(still, new Machine(rom));

/**
 * A screen's edit laid out and converted, the ROM not yet written: the colours cut, the screen captured, the
 * areas' cells given tiles, tools/screen-swap.py over the layer → `dir`/result.json and preview.png (what the
 * cartridge will draw — the build checks it by drawing it again from the ROM).
 */
export function layoutScreen(name: string, base: Uint8Array, edit: Edit, layerPath: string, dir: string, log: (s: string) => void, capture: Capture = emulate) {
  const still = SCREENS[name], r = RECIPES[name];
  const areas = edit.pieces.map((p) => p.area);
  mkdirSync(dir, { recursive: true });
  const rom = base.slice();
  if (r.attrRuns) for (const area of areas) cutAttrRuns(rom, r.attrRuns.at, r.attrRuns.count, area, still.rect, log);
  r.extra?.(rom);
  // The screen as this ROM draws it (the attribute colours already as they will be); then the edit's palettes —
  // into the ROM, and into the captured screen as the game will load them (both halves: background, sprites),
  // so a change of colours needs no new run of the emulator.
  let original = capture(still, rom);
  const pal = Object.entries(edit.palettes ?? {}).map(([k, c]) => [Number(k), [0x0f, ...c]] as [number, number[]]);
  if (pal.length) {
    patchPalette(rom, r.palette, pal);
    const p = original.palette.slice();
    for (const [slot, c] of pal) for (let k = 1; k < 4; k++) { p[slot * 4 + k] = c[k]; p[16 + slot * 4 + k] = c[k]; }
    original = { ...original, palette: p };
  }
  // The colour zones from the picture: the attribute table changed in the captured screen (the layout and the
  // converter then go by it) and kept for the script (runs/edit-<name>/attr.json).
  if (edit.zones) {
    // (animated: over all the frames — a block red in any of them, the finger's tip, is red from the first)
    const srcs = edit.animation && existsSync(edit.animation) ? (JSON.parse(readFileSync(edit.animation, 'utf8')) as Frames).frames.map((f) => f.png) : [layerPath];
    const at = pictureZones(srcs, original, still.rect, areas, r.bg, r.skinSprites);
    original = { ...original, nametable: [...original.nametable.slice(0, 960), ...at] };
    writeFileSync(resolve(dir, 'attr.json'), JSON.stringify(at));
    log(`${name}: colour zones from the picture`);
  } else rmSync(resolve(dir, 'attr.json'), { force: true });
  // (the dark round the head never counts, whatever the black threshold is)
  let cover = coverage(layerPath, Math.max(24, edit.black ?? 30));
  // Animated: every cell any frame paints wants a tile of its own (the layer's first, then the frames' others).
  if (edit.animation && existsSync(edit.animation)) {
    const seen = new Set(cover.map(([x, y]) => y * 32 + x));
    for (const f of (JSON.parse(readFileSync(edit.animation, 'utf8')) as Frames).frames)
      for (const c of coverage(f.png, Math.max(24, edit.black ?? 30))) if (!seen.has(c[1] * 32 + c[0])) { seen.add(c[1] * 32 + c[0]); cover.push(c); }
  }
  // The area's own sprites (the old face's highlights, the robot's body) blanked; the rest stay: only those wholly
  // inside an area (one that reaches out — the shoulder's highlights — is the body's).
  const tall = (original.ctrl & 0x20) !== 0;
  const own = canvasOf(original, r.sp, areas, r.bg).sprites.filter((n) => {
    const y = original.oam[n * 4] + 1, x = original.oam[n * 4 + 3], h = tall ? 16 : 8;
    return areas.some((a) => x >= a.x0 && x + 8 <= a.x1 && y >= a.y0 && y + h <= a.y1);
  });
  const lay = areaLayout(original, still.rect, areas, r.bg, own, r.free, cover, r.halfRows);
  // Skin by sprites: the old sprites' slots moved over the skin left in grey blocks (their tiles repainted).
  let inside: number[] = [], hidden = own, placed: { y: number; tile: number; attr: number; x: number }[] = [];
  if (r.skinSprites) {
    const layers = [layerPath, ...(edit.animation && existsSync(edit.animation) ? (JSON.parse(readFileSync(edit.animation, 'utf8')) as Frames).frames.map((f) => f.png) : [])];
    const sk = r.skinSprites.mix ? mixSprites(layers, lay.screen, r.bg, r.skinSprites.mix, own) : skinSprites(layerPath, lay.screen, r.skinSprites.box ? [r.skinSprites.box] : areas, r.skinSprites.palette, own);
    lay.screen = { ...lay.screen, oam: sk.oam };
    inside = sk.used; hidden = own.filter((n) => !sk.used.includes(n)); placed = sk.placed;
    log(`${name}: ${sk.used.length} skin sprites over the grey blocks (${sk.cells} cells of skin; ${own.length} slots)`);
  }
  // Hidden, not blanked: the rule the script and the check follow (the sprites of these palettes inside the areas;
  // the skin's sprites put in their slots first).
  if (r.hideOwn) writeFileSync(resolve(dir, 'hide.json'), JSON.stringify({ palettes: r.sp, areas, sprites: placed }));
  else rmSync(resolve(dir, 'hide.json'), { force: true });
  log(`${name}: ${lay.given} of ${lay.wanted} cells the photo covers given tiles (${lay.pool} free: ${lay.freed} from the old picture)`);
  writeFileSync(resolve(dir, 'options.json'), JSON.stringify({ screen: name, bg: r.bg, sp: r.sp, pal: [] }));
  const args = ['tools/screen-swap.py', '--canvas', resolve(dir, 'canvas.json'), '--photo', layerPath,
    '--parts', '0,0,1024,960>0,0,256,240', ...(edit.pixelArt ? ['--match', 'rgb', '--dither', 'none'] : r.convert),
    '--black', String(edit.black ?? 30), '--out', dir];
  if (edit.erase) args.push('--erase', edit.erase);
  const rect = still.rect, nt = lay.screen.nametable.slice(), rest = lay.rest.slice();
  const bytesOf = () => { const b: number[] = []; for (let ty = rect.row; ty < rect.row + rect.h; ty++) for (let tx = rect.col; tx < rect.col + rect.w; tx++) b.push(nt[ty * 32 + tx] & 255); return b; };
  // A split screen: the twins the game's own tiles need, put in the low pattern table now (the converter's base).
  if (lay.screen.low) {
    const low = { ...lay.screen.low, chr: lay.screen.low.chr.slice() };
    for (const k of lay.twins) low.chr.set(original.chr.subarray(k * 16, k * 16 + 16), k * 16);
    lay.screen = { ...lay.screen, low };
  }
  let sc = lay.screen, given = lay.given;
  // Converted, then the tiles that came out alike shared: all black → the blank tile 0, the same pattern → one
  // tile for all its cells; the tile numbers so freed go to the next cells the photo covers, and again — while
  // any are freed and cells still wait (a flat-black or flat-colour patch costs one tile, not one per cell).
  for (let pass = 0; ; pass++) {
    sc = { ...lay.screen, nametable: nt.slice() };
    const j = exportCanvas(sc, r.bg, r.sp, dir, { screen: sc, bytes: bytesOf(), blank: hidden, inside, free: 0 }, original, pass > 0, areas);
    execFileSync('python3', args, { stdio: ['ignore', 'ignore', 'inherit'] });
    // (not on a split screen: the sharing would hand out numbers its low rows cannot take; with half rows a freed
    // number goes only to a cell that may take it — 00-7F in those rows, §60)
    if (!rest.length || pass >= 5 || sc.low) { log(`${name}: ${j.cells.length} cells to paint (${given} of ${lay.wanted} covered, ${pass + 1} passes), ${own.length} sprites blanked`); break; }
    const res = JSON.parse(readFileSync(resolve(dir, 'result.json'), 'utf8')) as { cells: { tile: number; pixels: number[][] }[] };
    const to = new Map<number, number>(), keeper = new Map<string, number>(), freed: number[] = [];
    for (const c of res.cells) {
      if (to.has(c.tile) || keeper.has(JSON.stringify(c.pixels)) && keeper.get(JSON.stringify(c.pixels)) === c.tile) continue;
      const key = JSON.stringify(c.pixels);
      if (c.pixels.every((row) => row.every((v) => v === 0))) { to.set(c.tile, 0); freed.push(c.tile); }
      else if (keeper.has(key)) { to.set(c.tile, keeper.get(key)!); freed.push(c.tile); }
      else keeper.set(key, c.tile);
    }
    if (!freed.length) { log(`${name}: ${j.cells.length} cells to paint (${given} of ${lay.wanted} covered, ${pass + 1} passes), ${own.length} sprites blanked`); break; }
    for (let i = 0; i < 960; i++) if (to.has(nt[i]) && areas.some((a) => (i & 31) * 8 >= a.x0 && (i & 31) * 8 + 8 <= a.x1 && (i >> 5) * 8 >= a.y0 && (i >> 5) * 8 + 8 <= a.y1)) nt[i] = to.get(nt[i])!;
    const half = r.halfRows;
    for (const t of freed) {
      const k = rest.findIndex(([, ty]) => !half || ty < half[0] || ty >= half[1] || t < 0x80);
      if (k < 0) continue;
      const [c] = rest.splice(k, 1);
      nt[c[1] * 32 + c[0]] = t; given++;
    }
  }
  return { rom, sc, bytes: bytesOf(), own, inside, given, wanted: lay.wanted, twins: lay.twins, original, areas, sp: r.sp };
}

export function buildScreen(name: string, base: Uint8Array, log: (s: string) => void): Uint8Array {
  const still = SCREENS[name], dir = resolve(`runs/edit-${name}`);
  const edit = readEdit(name);
  const { rom, sc, bytes, own, inside, twins, original, areas, sp } = layoutScreen(name, base, edit, `art/edits/${name}-layer.png`, dir, log);
  const res = JSON.parse(readFileSync(resolve(dir, 'result.json'), 'utf8'));
  // The old face's sprites blanked first: a freed tile of theirs may be a cell's now.
  const chrStart = 16 + rom[4] * 16384;
  // (hidden ones too with blankOwn — but never a tile a moved sprite draws)
  const keep = new Set(inside.flatMap((n) => spriteTiles(sc, sc.oam[n * 4 + 1])));
  // (nor one a screen built before drew there: the hand's old sprites share tiles with the bike's skin — §57, the
  // bike's hands came out grey)
  const game = romFile(), others = (a: number) => base.subarray(chrStart + a, chrStart + a + 16).some((v, i) => v !== game[chrStart + a + i]);
  if (!RECIPES[name].hideOwn || RECIPES[name].blankOwn) for (const n of own) for (const a of spriteTiles(sc, sc.oam[n * 4 + 1])) if (!keep.has(a) && !others(a)) rom.fill(0, chrStart + a, chrStart + a + 16);
  const { rom: out } = patch(sc, rom, res);
  out.set(bytes, still.rect.rom);
  // A split screen: the tiles both banks must draw alike, copied into the low banks once the cells are written.
  if (sc.low) for (const k of twins) out.copyWithin(chrStart + bgTile(sc, k + 256), chrStart + bgTile(sc, k), chrStart + bgTile(sc, k) + 16);
  // Animated: every frame converted on this layout (runs/edit-<name>/anim.json, for the script), and the
  // frames' second palette (the cloud's whites) into the screen's palette entry, slot 1.
  if (edit.animation && existsSync(edit.animation)) {
    const a = animate(name, sc, out, edit.animation, dir, { bg: RECIPES[name].bg, sp, blank: own.filter((n) => !inside.includes(n)), inside, areas, bytes, twins, original }, log);
    if (a.palette1) patchPalette(out, RECIPES[name].palette, [[1, a.palette1]]);
  } else rmSync(resolve(dir, 'anim.json'), { force: true });
  return out;
}

/**
 * The CHR a screen lends while it shows (file offsets, whole 1K banks, runs of them): a split screen's borrowed banks,
 * and every bank its build changed. None of a screen's tiles stays in the ROM for good (§61): a tile free on the
 * screen's own frames is often another's elsewhere — the ending's in $61 were John's eyes, the stop-hand's in $53 were
 * Sarah's in the hospital, its skin sprites in $45/$46 the talks' after levels 1 and 3.
 */
export function lentRanges(name: string, before: Uint8Array, after: Uint8Array): [number, number][] {
  const chrStart = 16 + after[4] * 16384, banks = new Set<number>(), sp = SCREENS[name].split;
  if (sp) for (let b = sp.bank; b < sp.bank + (sp.keepR1 ? 2 : 4); b++) banks.add(b);
  for (let b = 0; b < (after.length - chrStart) / 0x400; b++) {
    const o = chrStart + b * 0x400;
    for (let i = 0; i < 0x400; i++) if (after[o + i] !== before[o + i]) { banks.add(b); break; }
  }
  const out: [number, number][] = [];
  for (const b of [...banks].sort((x, y) => x - y)) {
    const last = out[out.length - 1], at = chrStart + b * 0x400;
    if (last && last[1] === at) last[1] += 0x400; else out.push([at, at + 0x400]);
  }
  return out;
}
const hexOf = (b: Uint8Array) => Array.from(b, (v) => v.toString(16).padStart(2, '0').toUpperCase()).join('');

/**
 * A screen made from another's build (t2-screens.ts `from`: the head from the hand): that one's rectangle cut down
 * into its own (PRG, bank 5), and the script's PPU address for it set to where it lies in that one — so its colour
 * blocks (that one's zones, runs/edit-<name>/attr.json) and split fall the same. Its tiles are that one's.
 */
function deriveScreen(name: string, rom: Uint8Array, log: (s: string) => void) {
  const st = SCREENS[name], f = st.from!, src = SCREENS[f.screen];
  for (let r = 0; r < st.rect.h; r++) for (let c = 0; c < st.rect.w; c++) rom[st.rect.rom + r * st.rect.w + c] = rom[src.rect.rom + (f.row + r) * src.rect.w + f.col + c];
  const ppu = 0x2000 + (st.nt ?? 0) * 0x400 + st.rect.row * 32 + st.rect.col;
  // (a screen drawing the same rectangle at its own place — the mission screens — keeps its address)
  if (f.ppuAt !== undefined) { rom[f.ppuAt] = ppu & 0xff; rom[f.ppuAt + 1] = ppu >> 8; }
  mkdirSync(`runs/edit-${name}`, { recursive: true });
  if (existsSync(`runs/edit-${f.screen}/attr.json`)) writeFileSync(`runs/edit-${name}/attr.json`, readFileSync(`runs/edit-${f.screen}/attr.json`));
  else rmSync(`runs/edit-${name}/attr.json`, { force: true });
  // (that one's old sprites moved over its picture: the game puts the same ones elsewhere here — hidden, and those
  // of that one's over this one's rectangle put in their slots: the jacket's greys under the hair, not the wrist)
  if (existsSync(`runs/edit-${f.screen}/hide.json`)) {
    const hd = JSON.parse(readFileSync(`runs/edit-${f.screen}/hide.json`, 'utf8')) as { palettes: number[]; sprites?: { y: number; tile: number; attr: number; x: number }[] };
    const r = st.rect, sprites = (hd.sprites ?? []).filter((s) => s.x >= r.col * 8 && s.x + 8 <= (r.col + r.w) * 8 && s.y + 1 >= r.row * 8 && s.y + 9 <= (r.row + r.h) * 8);
    writeFileSync(`runs/edit-${name}/hide.json`, JSON.stringify({ palettes: hd.palettes, areas: f.hideAreas ?? [{ x0: 0, y0: 0, x1: 256, y1: 168 }], sprites }));
  } else rmSync(`runs/edit-${name}/hide.json`, { force: true });
  log(`${name}: ${f.screen}'s rectangle from column ${f.col}, row ${f.row} (${st.rect.w} x ${st.rect.h}), drawn at $${ppu.toString(16)}`);
}

export function buildAll(log: (s: string) => void = console.log) {
  const game = romFile();
  let rom = game;
  const built: string[] = [];
  // A screen's CHR — its split's borrowed banks and every bank it changed — kept apart (runs/edit-<name>/lent.json:
  // ranges of ours and the base to give back, the game's), the ROM given the base back for the next screens; the
  // script lends ours while the screen shows.
  const lentRoms: Record<string, Uint8Array> = {};
  for (const name of EDITABLE) {
    if (!existsSync(`art/edits/${name}.json`) || !existsSync(`art/edits/${name}-layer.png`)) { log(`${name}: no edit saved, left as the game has it`); continue; }
    const before = rom;
    rom = buildScreen(name, rom, log);
    built.push(name);
    const ranges = lentRanges(name, before, rom);
    if (ranges.length) {
      writeFileSync(`runs/edit-${name}/lent.json`, JSON.stringify({ ranges: ranges.map(([from, to]) => ({ from, to, ours: hexOf(rom.subarray(from, to)), base: hexOf(before.subarray(from, to)) })) }));
      lentRoms[name] = rom.slice();
      rom = rom.slice();
      for (const [from, to] of ranges) rom.set(before.subarray(from, to), from);
    } else rmSync(`runs/edit-${name}/lent.json`, { force: true });
  }
  for (const name of Object.keys(SCREENS)) if (!built.includes(name)) rmSync(`runs/edit-${name}/lent.json`, { force: true });
  // The screens made from another's (the head from the hand): only once that one is built.
  for (const [name, st] of Object.entries(SCREENS)) {
    if (!st.from) continue;
    if (!built.includes(st.from.screen)) { rmSync(`runs/edit-${name}/attr.json`, { force: true }); continue; }
    deriveScreen(name, rom, log);
    built.push(name);
  }
  // (the lent ones carry the screens after them too: every screen's bytes but the lent ranges, then its own lent)
  for (const name of Object.keys(lentRoms)) {
    const own = lentRoms[name], l = JSON.parse(readFileSync(`runs/edit-${name}/lent.json`, 'utf8')) as { ranges: { from: number; to: number }[] };
    lentRoms[name] = rom.slice();
    for (const r of l.ranges) lentRoms[name].set(own.subarray(r.from, r.to), r.from);
  }
  // (a screen made from another lends what that one lends)
  for (const [name, st] of Object.entries(SCREENS)) if (st.from && lentRoms[st.from.screen]) lentRoms[name] = lentRoms[st.from.screen];
  mkdirSync('out/screens', { recursive: true });
  writeFileSync('out/t2-boss-screens.nes', rom);
  const p = ips(game, rom);
  writeFileSync('out/t2-boss-screens.ips', p);
  // The cartridge's own check: every screen drawn again from the finished ROM (a split screen's with its lent banks
  // in), its zones sent and its old sprites hidden as the script does.
  const stamp = Date.now();
  for (const name of Object.keys(SCREENS)) {
    const m = new Machine(lentRoms[name] ?? rom);
    const st = SCREENS[name];
    if (existsSync(`runs/edit-${name}/attr.json`)) hookAttrOnce(m, onOf(m, st), JSON.parse(readFileSync(`runs/edit-${name}/attr.json`, 'utf8')), { nt: st.nt, rectAt: st.rectAt });
    if (existsSync(`runs/edit-${name}/hide.json`)) hookHideSprites(m, onOf(m, st), JSON.parse(readFileSync(`runs/edit-${name}/hide.json`, 'utf8')));
    // (the PPU's own frame: a capture redrawn would share any wrong idea of the banks with the preview)
    writeFileSync(`out/screens/${name}-after.png`, encodePng(stillFrame(st, m), 256, 240, 1));
    if (!existsSync(`out/screens/${name}-before.png`)) writeFileSync(`out/screens/${name}-before.png`, encodePng(render(stillScreen(st)), 256, 240, 1));
  }
  log(`out/t2-boss-screens.nes, .ips (${p.length} bytes) — ${built.join(', ') || 'nothing'} swapped`);
  // …and into the boss script, which puts them in when it starts (no patched ROM needed).
  const lua = writeLuaScreens('out/t2-boss-screens.nes');
  log(`fceux/boss-skin.lua: the screens as ${lua.runs} runs, ${lua.bytes} bytes`);
  return { built, stamp };
}

if (import.meta.url === `file://${process.argv[1]}`) buildAll();
