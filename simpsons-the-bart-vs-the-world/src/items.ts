/**
 * The things a map lays out for Bart to take (STATUS §8): not objects in the 15 slots (src/experiments/
 * object-census.ts) but a list of up to 32 drawn by the sprite master (`$E2F9`-`$E43F`: entries
 * Y = 1…`$0694`, below $21), each alive while its bit in `$05CB` (`$05CB + (Y - 1) / 8`, mask
 * `$E18C,Y`) is set. A list is 13 bytes the world's own code copies at a level's start (Egypt's:
 * `$8257`-`$8270` in bank 0, the record `$BDD8 + 19 × $051A`; the others at `$826A`, `$8386`, `$857D`,
 * `$884E` of their banks) to `$0694`-`$06A0`: the count, then six pointers into the banks at $8000-$BFFF
 * — x low and high (`$0E`, `$10`), y low and high (`$16`, `$1A`), the look (`$12`: the metasprite) and the
 * attributes (`$14`) — each array indexed by the entry, from 1. The place is the top-left of the
 * entry's sprites in the world's coordinates: the drawer takes off its camera `$56/$57`, `$58/$59` —
 * the map's camera (`$06D0`, `$06CE`) plus where the map lies in its world, (0, 0) but for map $F
 * (4608, 480: the Great Wall's second map, on from the first), 4 (0, 1440: the ship, below the
 * rigging) and 6 (3072, 480: the cave, on from the lake) (src/experiments/world-offsets.ts). Checked
 * on frame 17 904, three of the pyramid's to the pixel. Bart's `$057B`, `$057D` are in the same.
 *
 * Read where the run loads them: after each write into `$0694`-`$06A0` (the loaders copy in either
 * order) the 13 bytes and the PRG banks then, the last snapshot of the frame kept; the same list
 * loaded again is one list. Per entry, from the run:
 *   - the map: `$06CD` on the first frame it is alive inside the camera (an entry the run never has in
 *     view: the map 10 frames after its list's load), and its place on that map (mx, my): the world's
 *     less the map's offset in it;
 *   - taken: the frame its bit goes from set to clear with Bart (`$057B`, `$057D`) within 40 px — the
 *     pickups (`$06B3:$06B4`, two decimal digits, goes up then); a bit cleared with Bart further is
 *     not a pickup (the North Pole's list clears them as the screens go by);
 *   - its picture, per look (the list's look array and the metasprite: the same number is another
 *     picture in another world): on the first frame an entry of that look is alive well inside the
 *     camera with Bart away, the frame is played twice from the state before it — as it is, and with
 *     the entry's bit cleared — and the sprites of the page `$0300` only the first has are the entry's.
 * Out: out/levels/items.json and out/levels/items/<look key>.png.
 *   node --experimental-strip-types --no-warnings src/items.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { Run } from './run.ts';
import { loadState, saveState } from './machine.ts';
import { placeOf } from './maps.ts';

type Item = { n: number; x: number; y: number; look: number; attr: number; map: number; mx: number; my: number; taken: number | null; seen: boolean; shown: number; key: string };
type List = { id: number; frame: number; record: number; count: number; arrays: number[]; items: Item[] };
const hx = (v: number, w = 2) => v.toString(16).padStart(w, '0');

// Pass 1: the lists, the maps, the takes, a frame to picture each look on.
const lists: List[] = [];
const pick = new Map<string, { frame: number; n: number }>();
const loose = new Map<string, { frame: number; n: number }>();
{
  const run = new Run();
  const m = run.m;
  let current: List | null = null;
  let want: { frame: number; record: number } | null = null;
  let candidate: List | null = null;
  let pc = 0;
  m.hooks.exec = (p) => (pc = p);
  m.hooks.write = (a) => {
    if (a >= 0x694 && a <= 0x6a0) want = { frame: run.frame + 1, record: m.prgOffset(pc) };
  };
  m.hooks.step = () => {
    if (!want) return;
    const r = m.ram;
    const count = r[0x694];
    const ptr = (i: number) => r[0x695 + 2 * i] | (r[0x696 + 2 * i] << 8);
    const arrays = [0, 1, 2, 3, 4, 5].map((i) => m.prgOffset(ptr(i)));
    const at = (k: number, y: number) => m.peek(ptr(k) + y);
    const items: Item[] = [];
    for (let y = 1; y <= count && y < 0x21; y++) {
      const look = at(4, y);
      items.push({ n: y, x: at(0, y) | (at(1, y) << 8), y: at(2, y) | (at(3, y) << 8), look, attr: at(5, y), map: -1, mx: 0, my: 0, taken: null, seen: false, shown: 0, key: `${hx(arrays[4], 5)}-${hx(look)}` });
    }
    candidate = { id: -1, frame: want.frame, record: want.record, count, arrays, items };
    want = null;
  };
  const end = run.pads.length - 1;
  for (let f = 101; f <= end; f++) {
    run.to(f);
    if (candidate) {
      const c: List = candidate;
      candidate = null;
      const same = lists.find((l) => l.count === c.count && l.arrays.join() === c.arrays.join());
      if (same) current = same;
      else if (c.count) lists.push((current = { ...c, id: lists.length }));
      else current = null;
    }
    if (!current) continue;
    const r = m.ram;
    const bx = r[0x57b] | (r[0x57c] << 8);
    const by = r[0x57d] | (r[0x57e] << 8);
    const cx = (r[0x57] << 8) | r[0x56];
    const cy = (r[0x59] << 8) | r[0x58];
    const ox = cx - ((r[0x6d1] << 8) | r[0x6d0]);
    const oy = cy - ((r[0x6cf] << 8) | r[0x6ce]);
    const shownMask = m.lineMask[120] & 0x10;
    const place = (it: Item) => ((it.map = r[0x6cd]), (it.mx = it.x - ox), (it.my = it.y - oy));
    for (const it of current.items) {
      if (f === current.frame + 10 && it.map < 0) place(it);
      const alive = r[0x5cb + ((it.n - 1) >> 3)] & m.peek(0xe18c + it.n);
      if (alive) it.seen = true;
      else if (it.seen && it.taken === null && Math.hypot(bx - it.x, by - it.y) <= 40) it.taken = f;
      const sx = it.x - cx;
      const sy = it.y - cy;
      if (!alive || !shownMask || sx < 0 || sx >= 256 || sy < 0 || sy >= 240) continue;
      if (!it.shown++) place(it);
      const away = Math.hypot(bx - it.x, by - it.y);
      if (!pick.has(it.key) && sx >= 24 && sx <= 216 && sy >= 24 && sy <= 192 && away > 56) pick.set(it.key, { frame: f, n: it.n });
      // A look always near Bart (the lake's): one well inside the screen with him 32 px off will do.
      else if (!pick.has(it.key) && !loose.has(it.key) && sx >= 16 && sx <= 224 && sy >= 16 && sy <= 200 && away > 32) loose.set(it.key, { frame: f, n: it.n });
    }
  }
}

// Pass 2: each look's picture, from the frame played with and without the entry.
for (const [k, v] of loose) if (!pick.has(k)) pick.set(k, v);
type Sprite = { y: number; tile: number; attr: number; x: number; rows: number[][] };
const looks: Record<string, { w: number; h: number; dx: number; dy: number; frame: number }> = {};
mkdirSync('out/levels/items', { recursive: true });
{
  const run = new Run();
  const m = run.m;
  const ppu = m.ppu as unknown as { spriteRow(tile: number, row: number, tall: boolean, sprite: boolean): [number, number]; ctrl: number; palette: Uint8Array };
  const page = (): Sprite[] => {
    const tall = (ppu.ctrl & 0x20) !== 0;
    const h = tall ? 16 : 8;
    const out: Sprite[] = [];
    for (let o = 0; o < 256; o += 4) {
      const y = m.ram[0x300 + o];
      if (y >= 0xef) continue;
      const tile = m.ram[0x301 + o];
      const attr = m.ram[0x302 + o];
      const rows: number[][] = [];
      for (let row = 0; row < h; row++) {
        const [lo, hi] = ppu.spriteRow(tile, attr & 0x80 ? h - 1 - row : row, tall, true);
        const line: number[] = [];
        for (let col = 0; col < 8; col++) {
          const bit = attr & 0x40 ? col : 7 - col;
          const c = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
          line.push(c ? NES_RGB[ppu.palette[0x10 + (attr & 3) * 4 + c] & 0x3f] : -1);
        }
        rows.push(line);
      }
      out.push({ y: y + 1, tile, attr, x: m.ram[0x303 + o], rows });
    }
    return out;
  };
  const sig = (s: Sprite) => `${s.x},${s.y},${s.tile},${s.attr}`;
  const byFrame = [...pick].sort((p, q) => p[1].frame - q[1].frame);
  for (const [key, { frame, n }] of byFrame) {
    run.to(frame - 1);
    const s = saveState(m);
    const before = run.frame;
    run.to(frame);
    const r = m.ram;
    const cx = (r[0x57] << 8) | r[0x56];
    const cy = (r[0x59] << 8) | r[0x58];
    const a = page();
    loadState(m, s);
    run.frame = before;
    const mask = m.peek(0xe18c + n);
    const at = 0x5cb + ((n - 1) >> 3);
    // Cleared as the frame starts (its line 241 is where the run's pad changes, run.ts).
    let cleared = false;
    const prev = m.nes.beforeVblank;
    m.nes.beforeVblank = () => {
      prev?.();
      if (!cleared) (m.ram[at] &= ~mask), (cleared = true);
    };
    m.ram[at] &= ~mask;
    run.to(frame);
    m.nes.beforeVblank = prev;
    const b = new Map<string, number>();
    for (const sp of page()) b.set(sig(sp), (b.get(sig(sp)) ?? 0) + 1);
    const mine: Sprite[] = [];
    for (const sp of a) {
      const k = sig(sp);
      if (b.get(k)) b.set(k, b.get(k)! - 1);
      else mine.push(sp);
    }
    loadState(m, s);
    run.frame = before;
    if (!mine.length) continue;
    const it = lists.flatMap((l) => l.items).find((i) => i.key === key && i.n === n)!;
    const x0 = Math.min(...mine.map((p) => p.x));
    const y0 = Math.min(...mine.map((p) => p.y));
    const w = Math.max(...mine.map((p) => p.x + 8)) - x0;
    const h = Math.max(...mine.map((p) => p.y + p.rows.length)) - y0;
    const pixels = new Int32Array(w * h).fill(-1);
    for (const sp of [...mine].reverse()) {
      sp.rows.forEach((line, row) => line.forEach((c, col) => {
        if (c >= 0) pixels[(sp.y - y0 + row) * w + sp.x - x0 + col] = c;
      }));
    }
    writeFileSync(`out/levels/items/${key}.png`, encodePng(pixels, w, h, 1));
    looks[key] = { w, h, dx: x0 + cx - it.x, dy: y0 + cy - it.y, frame };
  }
}

/**
 * What each look is (src/experiments/item-effects.ts: the cells every take of it changes). Looks 0-6
 * are the same things in every world (the same pictures); the others are a world's own.
 *   0 a small Krusty face, 2 a Krusty cup: points (the score's digits `$06B3`-`$06B7` go up)
 *   1 a Krusty head: a collectible — `$04E7` counts them, the count Krusty's card shows a level's end
 *   3 Bart's Bartman figure: Bart becomes Bartman (and points)
 *   4 an extra life (`$06C1`, the lives, 3 → 5 by the run's end; the last card says LIVES 05)
 *   5 a golden Krusty bust: the run takes none
 *   6 a bottle rocket pack: ten more shots (`$06BE`, the shots' tens)
 */
const KINDS: Record<number, [string, string]> = {
  0x00: ['Krusty face', 'points'],
  0x01: ['Krusty head', 'collectible'],
  0x02: ['Krusty cup', 'points'],
  0x03: ['Bartman', 'power'],
  0x04: ['extra life', 'power'],
  0x05: ['Krusty bust', 'points'],
  0x06: ['rocket pack', 'power'],
};
/** A world's own looks, by picture (out/levels/items/<key>.png). */
const OWN: Record<string, [string, string]> = {
  '0c6bf-64': ['MAP sign', 'sign'],
  '08665-53': ['MAP sign', 'sign'],
  '00564-46': ['MAP sign', 'sign'],
  '004c4-46': ['MAP sign', 'sign'],
  '00605-46': ['MAP sign', 'sign'],
  '04a24-7c': ['MAP sign', 'sign'],
  '04cd9-7c': ['MAP sign', 'sign'],
  '10589-60': ['EXIT sign', 'sign'],
  '00605-4b': ['Homer', 'family'],
  '08665-4f': ['Krusty in a block of ice', 'other'],
  '08665-3f': ['green bottle', 'other'],
  '10522-38': ['statue', 'other'],
};
const lookName = (key: string, look: number): [string, string] => OWN[key] ?? KINDS[look] ?? [`look $${hx(look)}`, 'other'];
const recordOf = new Map(lists.map((l) => [l.id, l.record]));
/** A look never pictured takes the picture of the same number in the same world, else (0-6) in any. */
function pictureOf(key: string, look: number, list: number): string | null {
  if (looks[key]) return key;
  const world = recordOf.get(list);
  const same = lists.filter((l) => l.record === world).flatMap((l) => l.items).find((i) => i.look === look && looks[i.key]);
  if (same) return same.key;
  const any = lists.flatMap((l) => l.items).find((i) => i.look === look && looks[i.key] && look <= 6);
  return any ? any.key : null;
}
const items = lists.flatMap((l) => l.items.map((it) => {
  const [name, group] = lookName(it.key, it.look);
  return { list: l.id, n: it.n, map: it.map, x: it.mx, y: it.my, wx: it.x, wy: it.y, look: it.look, key: it.key, pic: pictureOf(it.key, it.look, l.id), name, group, taken: it.taken, shown: it.shown, num: 0 };
}));
// Numbered in the order the run takes them, per page level (two glued maps count on).
for (const n of new Set(items.map((i) => placeOf(i.map)?.n))) {
  const taken = items.filter((i) => placeOf(i.map)?.n === n && i.taken !== null).sort((p, q) => p.taken! - q.taken!);
  taken.forEach((t, k) => (t.num = k + 1));
}
writeFileSync('out/levels/items.json', JSON.stringify({ lists: lists.map((l) => ({ id: l.id, frame: l.frame, record: l.record, count: l.count, arrays: l.arrays })), looks, items }) + '\n');
for (const l of lists) {
  const its = items.filter((i) => i.list === l.id);
  const maps = [...new Set(its.map((i) => hx(i.map)))].join(',');
  console.log(`list ${l.id} (f${l.frame}, loader prg ${hx(l.record, 5)}, x array prg ${hx(l.arrays[0], 5)}): ${l.count} entries on maps ${maps}; ${its.filter((i) => i.shown).length} in view, ${its.filter((i) => i.taken !== null).length} taken; looks ${[...new Set(its.map((i) => hx(i.look)))].join(',')}`);
}
const keys = new Set(items.map((i) => i.key));
console.log(`${Object.keys(looks).length} of ${keys.size} looks pictured; never in view: ${[...keys].filter((k) => !looks[k]).join(' ')}`);
