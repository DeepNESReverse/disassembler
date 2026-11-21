/**
 * A screen's canvas for the photo converter (tools/screen-swap.py): the cells and sprites that may be
 * repainted, their palettes' colours, and the screen as it is (PNG) for everything around them. STATUS §40.
 *   node --experimental-strip-types --no-warnings src/screen/export-canvas.ts <out dir>   (Terminator 2's title)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../../libs/nes/src/png.ts';
import { NES_RGB } from '../../libs/nes/src/palette.ts';
import { canvasOf } from './canvas.ts';
import { attrOf, bgTile, render, spriteMask, spriteTiles, type Screen } from './screen.ts';
import { SCREENS, stillScreen } from './t2-screens.ts';
import { fillHoles, relayout, relayoutCells, T2_TITLE_RECT, type Area, type Layout } from './layout.ts';
import { readFileSync } from 'node:fs';

export function exportCanvas(sc: Screen, bgPalettes: number[], spPalettes: number[], out: string, layout?: Layout, before?: Screen, sharedOk = false, area?: Area | Area[]) {
  mkdirSync(out, { recursive: true });
  const bg = canvasOf(sc, bgPalettes, area, undefined, sharedOk);
  const sp = layout ? { sprites: layout.inside } : canvasOf(sc, spPalettes, undefined, bgPalettes);
  const tall = (sc.ctrl & 0x20) !== 0;
  const pal = (i: number) => [0, 1, 2, 3].map((k) => NES_RGB[sc.palette[i * 4 + k] & 0x3f]);
  const json = {
    width: 256, height: 240,
    cells: bg.cells.map(([tx, ty, tile]) => ({ x: tx * 8, y: ty * 8, tile, palette: attrOf(sc.nametable, tx, ty), colours: pal(attrOf(sc.nametable, tx, ty)) })),
    sprites: sp.sprites.map((n) => {
      const a = sc.oam[n * 4 + 2];
      return { n, x: sc.oam[n * 4 + 3], y: sc.oam[n * 4] + 1, tile: sc.oam[n * 4 + 1], h: tall ? 16 : 8, hflip: !!(a & 0x40), vflip: !!(a & 0x80), behind: !!(a & 0x20), palette: a & 3, colours: pal(4 + (a & 3)) };
    }),
    background: 'screen.png',
    // Each canvas tile's place(s) in CHR ROM, for checking the rest of the game does not draw them too.
    addresses: Object.fromEntries([
      ...bg.cells.map(([, , tile]) => [`c${tile}`, [bgTile(sc, tile)]]),
      ...sp.sprites.map((n) => [`s${n}`, spriteTiles(sc, sc.oam[n * 4 + 1])]),
    ]),
    ...(layout ? { blank: layout.blank, rect: layout.bytes } : {}),
  };
  writeFileSync(resolve(out, 'canvas.json'), JSON.stringify(json, null, 1));
  // What stays under the canvas: the screen without the canvas's own sprites (their tiles are rewritten).
  writeFileSync(resolve(out, 'screen.png'), encodePng(render(sc, true, new Set([...sp.sprites, ...(layout?.blank ?? [])])), 256, 240, 1));
  writeFileSync(resolve(out, 'original.png'), encodePng(render(before ?? sc), 256, 240, 1));
  // Where sprites that stay cover the picture: those pixels are not the converter's to choose.
  const mask = spriteMask(sc, new Set([...sp.sprites, ...(layout?.blank ?? [])]));
  writeFileSync(resolve(out, 'fixed.png'), encodePng(Uint32Array.from(mask, (v) => (v ? 0xffffff : 0)), 256, 240, 1));
  return json;
}

/**
 * Options from the command line: --bg 0,2 (background palettes to repaint), --sp 1,2 (sprite palettes), --pal
 * "0:0f,07,17,27;2:0f,07,17,27" (palette slots 0-7 given new colours — the converter then uses those).
 */
export function options(argv: string[]) {
  const get = (k: string) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
  const list = (v: string | undefined, d: number[]) => (v ? v.split(',').map(Number) : d);
  const pal = new Map<number, number[]>();
  for (const part of (get('--pal') ?? '').split(';').filter(Boolean)) {
    const [slot, cols] = part.split(':');
    pal.set(Number(slot), cols.split(',').map((c) => parseInt(c, 16)));
  }
  const block = get('--block')?.split(',').map(Number);
  const noSprites = argv.includes('--no-sprites');
  // --shared: tiles several picture cells use are taken too (one pattern for all of them).
  const sharedOk = argv.includes('--shared');
  // --area x0,y0,x1,y1: only that part of the picture is repainted (cells, sprites, holes); the rest stays.
  const ar = get('--area')?.split(',').map(Number);
  const area = ar ? { x0: ar[0], y0: ar[1], x1: ar[2], y1: ar[3] } : undefined;
  const screen = get('--screen') ?? 'title';
  // --fill free.json --centre x,y: blank cells of the picture's zones given those free tiles, nearest first.
  const fill = get('--fill'), centre = get('--centre')?.split(',').map(Number) as [number, number] | undefined;
  // --fill-palettes 3: only blank cells of those zones get free tiles (default: --bg's).
  const fillPalettes = get('--fill-palettes')?.split(',').map(Number);
  const clear = get('--clear')?.split(';').map((b) => b.split(',').map(Number));
  // --cells cells.json: a new layout by the converter's list of cells, best covered first (tools/screen-swap.py --plan).
  const cellsFile = get('--cells');
  return { bg: list(get('--bg'), [0]), sp: list(get('--sp'), [1]), pal, block, noSprites, sharedOk, area, screen, fill, centre, fillPalettes, clear, cellsFile, out: argv.find((a, i) => i > 1 && !a.startsWith('--') && !argv[i - 1].startsWith('--')) };
}

/**
 * The screen with palettes given new colours. On Terminator 2's title the background's and the sprites' come
 * from one table entry, so palette n (0-3) is both slot n and slot n + 4: give 0-3 only.
 */
export function withPalettes(sc: Screen, pal: Map<number, number[]>): Screen {
  const palette = sc.palette.slice();
  for (const [slot, cols] of pal) {
    if (slot > 3) throw new Error(`palette ${slot}: give 0-3 (the background's and the sprites' are one here)`);
    cols.forEach((c, k) => { palette[slot * 4 + k] = c; palette[(slot + 4) * 4 + k] = c; });
  }
  return { ...sc, palette };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const o = options(process.argv);
  const out = o.out ?? 'runs/title-swap';
  const still = SCREENS[o.screen];
  if (!still) throw new Error(`--screen ${o.screen}: one of ${Object.keys(SCREENS)}`);
  const original = stillScreen(still);
  let sc = withPalettes(original, o.pal);
  // --block c,r,w,h: the head's rectangle laid out anew, the photo in a block of cells with tiles of its own.
  const lay = o.cellsFile ? relayoutCells(sc, still.rect, JSON.parse(readFileSync(o.cellsFile, 'utf8')), o.bg, o.sp) : o.block ? relayout(sc, T2_TITLE_RECT, { col: o.block[0], row: o.block[1], w: o.block[2], h: o.block[3] }, o.bg, o.sp, !o.noSprites) : undefined;
  if (lay) { sc = lay.screen; console.log(`layout: ${lay.free} tiles free, ${lay.inside.length} sprites inside the block, ${lay.blank.length} blanked`); }
  let holes: { bytes: number[] } | undefined;
  if (o.fill) {
    const free = JSON.parse(readFileSync(o.fill, 'utf8')) as number[];
    const h = fillHoles(sc, still.rect, o.fillPalettes ?? o.bg, free, o.centre ?? [128, 120], Infinity, o.area);
    sc = h.screen; holes = h;
    console.log(`holes: ${h.filled} of ${h.holes} blank cells given tiles of their own`);
    // --clear "x0,y0,x1,y1;...": the rectangle's cells inside those boxes made blank (tile 0) — a shared tile's
    // stray bits the photo cannot paint over (it keeps the game's pattern), e.g. specks off the old head's edge.
    if (o.clear) {
      const nt = sc.nametable.slice(), r = still.rect;
      let n = 0;
      for (const [x0, y0, x1, y1] of o.clear) for (let ty = r.row; ty < r.row + r.h; ty++) for (let tx = r.col; tx < r.col + r.w; tx++)
        if (tx * 8 >= x0 && tx * 8 + 8 <= x1 && ty * 8 >= y0 && ty * 8 + 8 <= y1 && nt[ty * 32 + tx] !== 0) { nt[ty * 32 + tx] = 0; n++; }
      sc = { ...sc, nametable: nt };
      holes = { bytes: [] };
      for (let ty = r.row; ty < r.row + r.h; ty++) for (let tx = r.col; tx < r.col + r.w; tx++) holes.bytes.push(nt[ty * 32 + tx]);
      console.log(`clear: ${n} cells blanked`);
    }
  }
  // Holes filled: the picture's sprites stay as the canvas has them (over its cells).
  // (--no-sprites: blanked instead — only for sprites that are the picture's own, see chr-tile-use.ts.)
  const own = holes ? canvasOf(sc, o.sp, o.area, o.bg).sprites : [];
  const holesLayout = holes ? { screen: sc, bytes: holes.bytes, blank: o.noSprites ? own : [], inside: o.noSprites ? [] : own, free: 0 } : undefined;
  const j = exportCanvas(sc, o.bg, o.sp, out, lay ?? holesLayout, original, o.sharedOk, o.area);
  writeFileSync(resolve(out, 'options.json'), JSON.stringify({ screen: o.screen, bg: o.bg, sp: o.sp, pal: [...o.pal], block: o.block }));
  console.log(`${j.cells.length} cells, ${j.sprites.length} sprites (bg ${o.bg}, sprites ${o.sp}${o.pal.size ? `, palettes ${[...o.pal.keys()]}` : ''}) -> ${out}`);
}
