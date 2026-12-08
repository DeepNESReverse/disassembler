/**
 * The Objects chapter's pictures: every kind of object and item, drawn as the game draws it — from
 * Randil's TAS played on the game-kit machine (in step with FCEUX, STATUS §32), and the eggs (type
 * 1), which the run never wakes on screen, from a no-clip flight to level 1's (STATUS §33).
 *
 * Each sprite of the game's buffer ($0200, sent to the PPU at the next NMI) is given to whoever
 * wrote it: the object drawer (B12:$9CA8, drawer X → object slot `$F6,X`; frames laid by $9F4C) or
 * the items' (bank 0). Per (kind, level) the frame with the most sprites of one slot, wholly in the
 * field, in the kind's usual animation (`$04C0`), is kept and drawn on the next frame's PPU (its
 * palette and the CHR banks of each line, the picture this buffer makes), as prisoner-sprites.ts
 * does. Items the same way, from the item table ($22: X, Y, kind; drawn while `$071B + i` bit 1 is
 * set and bit 0, taken, is not).
 *
 * → out/levels/kinds/<key>.png (key t<type>-<level>, hero-<level>, i<kind>-<level>) and
 * out/levels/kinds-found.json: per key the frame, slot, animation, sprites and the picture's place
 * from the object's X/Y.
 *   node --experimental-strip-types src/objects-table.ts [file.fm2]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Machine as KitMachine } from '../../game-kit/src/machine.ts';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { TRANSPARENT } from '../libs/nes/src/ppu.ts';
import { romFile } from './rom.ts';
import { Level, LEVELS } from './level.ts';
import { cardState } from './teleport.ts';
import { lead, noclip, route } from './noclip.ts';

const FM2 = process.argv[2] ?? `${process.env.HOME}/Downloads/alien3-randil.fm2`;
const rom = romFile();
const text = readFileSync(FM2, 'utf8');
const sum = text.match(/^romChecksum base64:(\S+)/m)?.[1];
if (sum !== createHash('md5').update(rom.subarray(16)).digest('base64')) throw new Error(`${FM2}: not this ROM's movie`);
const BITS = [128, 64, 32, 16, 8, 4, 2, 1];
const pads = text.split('\n').filter((l) => l.startsWith('|')).map((l) => [...(l.split('|')[2] ?? '')].reduce((b, c, i) => (c !== '.' && c !== ' ' ? b | BITS[i] : b), 0));

/** The animation (`$04C0`) a kind is shown in: the one it waits or walks in; the drip (8) opened. */
const ANIM: Record<number, number> = { 8: 2 };
const ITEM_BOX: [number, number, number, number] = [-2, -2, 18, 18]; // 16 × 16 from (X, Y+1)
const ITEM = 100, OTHER = -2;

type M = { ram: Uint8Array; cart: { chr: Uint8Array; prg: Uint8Array }; ppu: { snapshot(): { ctrl: number; palette: Uint8Array | number[]; chrLines?: number[][] } }; hooks: { exec?(pc: number): void; write?(a: number, v: number): void }; bankAt(a: number): number; cpu: { x: number } };
type Entry = { x: number; y: number; tile: number; attr: number; owner: number };
type Found = { key: string; frame: number; level: number; slot: number; anim: number; score: number; entries: Entry[]; at: [number, number] };
const best = new Map<string, Found>();
const result: Record<string, object> = {};
mkdirSync('out/levels/kinds', { recursive: true });

function draw(f: Found, m: M) {
  const s = m.ppu.snapshot();
  const e = f.entries;
  const x0 = Math.min(...e.map((t) => t.x)), y0 = Math.min(...e.map((t) => t.y));
  const w = Math.max(...e.map((t) => t.x)) - x0 + 8, h = Math.max(...e.map((t) => t.y)) - y0 + 8;
  const pix = new Uint32Array(w * h).fill(TRANSPARENT);
  const chr = m.cart.chr, table = s.ctrl & 0x08 ? 0x1000 : 0;
  // Earlier entries win where they overlap, as on the PPU: drawn last to first.
  for (const t of [...e].reverse())
    for (let row = 0; row < 8; row++) {
      const rr = t.attr & 0x80 ? 7 - row : row, a = table + t.tile * 16 + rr;
      const at = s.chrLines![Math.min(239, Math.max(0, t.y + row))][a >> 10] + (a & 0x3ff);
      for (let col = 0; col < 8; col++) {
        const bit = t.attr & 0x40 ? col : 7 - col;
        const c = ((chr[at] >> bit) & 1) | (((chr[at + 8] >> bit) & 1) << 1);
        if (c) pix[(t.y - y0 + row) * w + (t.x - x0 + col)] = NES_RGB[s.palette[0x10 + (t.attr & 3) * 4 + c] & 0x3f];
      }
    }
  writeFileSync(`out/levels/kinds/${f.key}.png`, encodePng(pix, w, h));
  result[f.key] = { frame: f.frame, level: f.level, slot: f.slot, anim: f.anim, sprites: e.length, dx: x0 - f.at[0], dy: y0 - f.at[1], w, h };
}

/**
 * Watch `m`'s sprite buffer: who wrote each entry. Returns a function that, after a frame, offers
 * every slot's and item's sprites (the frame's `f`) and returns what should be drawn on the next.
 */
function watch(m: M) {
  const r = m.ram;
  const owner = new Int16Array(64).fill(OTHER);
  // No per-instruction hook (it slows the machine tenfold): at the write, the frame being laid is
  // ($54) (B12:$9F4D), which $9CBB took from `$072B + 2X` — so the drawer X, and its slot `$F6,X`.
  // Items are laid by bank 0 (B13:$B095 → bank 0 $9CCF) with the frame pointer elsewhere.
  m.hooks.write = (a) => {
    if (a < 0x200 || a >= 0x300) return;
    const e = (a - 0x200) >> 2;
    if (m.bankAt(0x8000) === 0) { owner[e] = ITEM; return; }
    const p = r[0x54] | (r[0x55] << 8);
    // Two drawers can show the same frame: then the one the loop at B12:$9C41 is on ($03).
    const xs = [0, 1, 2, 3, 4, 5, 6, 7].filter((x) => (r[0x72b + 2 * x] | (r[0x72c + 2 * x] << 8)) === p && r[0xd6 + x]);
    const x = xs.includes(r[0x03]) ? r[0x03] : xs[0];
    owner[e] = x === undefined ? OTHER : x ? r[0xf6 + x] : 0;
  };
  return (f: number, cx: number, cy: number, items: { i: number; x: number; y: number; kind: number }[], only?: number[]): Found[] => {
    const lv = r[0xa8] + 1;
    if (lv < 1 || lv > LEVELS) return [];
    const oam: Entry[] = [];
    for (let e = 0; e < 64; e++) if (r[0x200 + e * 4] < 0xef) oam.push({ y: r[0x200 + e * 4] + 1, tile: r[0x201 + e * 4], attr: r[0x202 + e * 4], x: r[0x203 + e * 4], owner: owner[e] });
    const out: Found[] = [];
    const take = (key: string, slot: number, anim: number, pref: number, entries: Entry[], at: [number, number]) => {
      if (!entries.length) return;
      const x0 = Math.min(...entries.map((t) => t.x)), x1 = Math.max(...entries.map((t) => t.x)) + 8;
      const y0 = Math.min(...entries.map((t) => t.y)), y1 = Math.max(...entries.map((t) => t.y)) + 8;
      // Wholly in the field: nothing at the screen's edges, where the drawer drops what is off it.
      if (x0 < 4 || x1 > 252 || y0 < 4 || y1 > 172) return;
      const score = (anim === pref ? 1000 : 0) + entries.length;
      if ((best.get(key)?.score ?? -1) >= score) return;
      const found = { key, frame: f, level: lv, slot, anim, score, entries, at };
      best.set(key, found);
      out.push(found);
    };
    for (let s = 0; s < 32; s++) {
      if (only && !only.includes(s)) continue;
      // On screen: state 3; the boss ($0D) is in state 2 all through its fight.
      if (s && r[0x400 + s] !== 3 && r[0x400 + s] !== 2) continue;
      const type = r[0x4e0 + s], sx = (r[0x420 + s] | (r[0x440 + s] << 8)) - cx, sy = (r[0x460 + s] | (r[0x480 + s] << 8)) - cy;
      // One kind can have several looks (type 2 starts some aliens in animation 4): each animation
      // but the usual one and dying (1) gets its own key, t<type>.a<anim>-<level>.
      const anim = r[0x4c0 + s], pref = s ? ANIM[type] ?? 0 : 0;
      const look = anim === pref || anim === 1 || !s ? '' : `.a${anim}`;
      take(s ? `t${type.toString(16)}${look}-${lv}` : `hero-${lv}`, s, anim, look ? anim : pref, oam.filter((t) => t.owner === s), [sx, sy]);
    }
    for (const it of only ? [] : items) {
      const flags = r[0x71b + it.i];
      if (!(flags & 2) || flags & 1) continue;
      const sx = it.x - cx, sy = it.y + 1 - cy;
      take(`i${it.kind}-${lv}`, it.i, 0, 0, oam.filter((t) => t.owner === ITEM && t.x >= sx + ITEM_BOX[0] && t.x + 8 <= sx + ITEM_BOX[2] && t.y >= sy + ITEM_BOX[1] && t.y + 8 <= sy + ITEM_BOX[3]), [it.x - cx, it.y - cy]);
    }
    return out;
  };
}

const prg = new KitMachine(rom, {}).cart.prg;
const items = Array.from({ length: LEVELS }, (_, n) => {
  const h = new Level(prg, n).header;
  const at = h.bytes[0x22 - 4 + 12] | (h.bytes[0x22 - 4 + 13] << 8);
  const b = (a: number) => prg[h.blocksBank * 0x2000 + (a & 0x1fff)];
  return Array.from({ length: 16 }, (_, i) => ({ i, x: b(at + i) | (b(at + 16 + i) << 8), y: b(at + 32 + i) | (b(at + 48 + i) << 8), kind: b(at + 64 + i) })).filter((t) => t.x < 2048);
});

// 1. Randil's run.
{
  const m = new KitMachine(rom, {}) as unknown as M & { nes: { beforeVblank?: () => void; buttons: number }; frame(b: number, p: number): void };
  let k = -1;
  m.nes.beforeVblank = () => { k++; m.nes.buttons = pads[k] ?? 0; };
  const r = m.ram;
  const wd = (a: number) => (((r[a] | (r[a + 1] << 8)) << 16) >> 16);
  const offer = watch(m);
  let pending: Found[] = [];
  for (let f = 0; f < pads.length; f++) {
    const cx = wd(0x1a), cy = wd(0x1c);
    m.frame(m.nes.buttons, 0);
    for (const p of pending) draw(p, m);
    pending = offer(f, cx, cy, items[r[0xa8]] ?? []);
    if (f % 10000 === 0) console.log(`frame ${f} level ${r[0xa8] + 1}: ${best.size} so far`);
  }
}

// 2. The eggs: level 1's object 1 (type 1, STATUS §33), the camera flown to it with no-clip and left
// at rest, the player in its dead zone (as src/experiments/type-1-8.ts).
for (const [n, obj] of [[0, 1]] as const) {
  const { m } = cardState(n);
  const r = m.ram;
  const offer = watch(m as unknown as M);
  let cur: [number, number] | null = null;
  m.nes.beforeVblank = noclip(m, () => cur);
  m.frames(1180 - 900);
  const camera = () => [((r[0x1a] | (r[0x1b] << 8)) << 16) >> 16, ((r[0x1c] | (r[0x1d] << 8)) << 16) >> 16] as [number, number];
  const o = { x: r[0x420 + obj] | (r[0x440 + obj] << 8), y: r[0x460 + obj] | (r[0x480 + obj] << 8) };
  const top = Math.floor(o.y / 240) * 240;
  const goal: [number, number] = [Math.max(0, Math.round((o.x - 200) / 4) * 4), top];
  for (const wp of route(camera(), goal))
    for (let f = 0; f < 6000; f++) {
      cur = lead(m, wp);
      m.frame(0);
      const [cx, cy] = camera();
      if (Math.abs(cx - wp[0]) <= 2 && Math.abs(cy - wp[1]) <= 2) break;
    }
  let pending: Found[] = [];
  for (let f = 0; f < 200; f++) {
    const [cx, cy] = camera();
    cur = [cx + 112, cy + 88];
    m.frame(0);
    for (const p of pending) draw(p, m as unknown as M);
    pending = offer(f, cx, cy, [], [obj]);
  }
}

const keys = Object.keys(result).sort();
writeFileSync('out/levels/kinds-found.json', JSON.stringify(Object.fromEntries(keys.map((k) => [k, result[k]])), null, 1) + '\n');
console.log(keys.map((k) => `${k}: ${JSON.stringify(result[k])}`).join('\n'));
