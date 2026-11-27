/**
 * Every kind of object the run meets, one picture a kind, with how many times the run brings it and
 * in which levels, for xrom's Objects chapter (STATUS §13): out/levels/kinds.json and
 * out/levels/kinds/<id>.png.
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 *
 * The slots (`src/experiments/enemy-slots.ts`): X 0-5, the flag `$0F,X` (0 empty), the kind
 * `$16,X` — written from the enemy data's byte 1 by `$C208`, or by the game itself (a cannon's
 * bullet, Lakitu's spiny, Bowser's fire, the power-up out of a block, the flag) — x `$6E,X:$87,X`,
 * y `$CF,X`. A birth is the flag going from 0 to set; its kind is `$16,X` then.
 *
 * The picture is read off the game: the slot's sprites are the six entries of the sprite page from
 * `$06E5,X` (1-1's goombas: the slot at x 675, camera 521, has its sprites at screen x 153). The page
 * is taken when the NMI sends it (`$4014`), with the slot table as it stands then and the palette;
 * the frame of play with the most of the slot's drawn pixels is kept — a pose upside down counting half,
 * a frame on the ground half again — cut to what is drawn (`PICK=<id>:<frame>,…` puts a frame of one's own choosing instead).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { TRANSPARENT } from '../libs/nes/src/ppu.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { Run } from './run.ts';
import { chr } from './level.ts';
import { enemies } from './enemies.ts';
import { GROUPS, NAMES, PICKS, WORDS } from './kind-names.ts';

interface Best {
  frame: number;
  score: number;
  pixels: Uint32Array;
  w: number;
  h: number;
  /** The sprites drawn: tile @ x, y from the slot (TILES=1 prints them). */
  tiles?: string;
  /** The picture's top-left from the slot's place. */
  dx: number;
  dy: number;
}
interface Kind {
  /** The row's id: `t<kind>`, the power-up by its type (`i0-i3`), Toad or the princess (`t35`,
   * `t35p`), Mario by his state (`h0-h2`). */
  id: string;
  type: number;
  count: number;
  levels: Set<number>;
  worlds: Set<number>;
  first: number;
  best: Best | null;
  /** Where a slot of it is born, less its enemy-data entry's x and y: every birth with an entry of
   * its kind within 24 px of it (`$C1AE`: the entry's page and x; its row × 16). */
  offsets: Map<string, number>;
}

const run = new Run();
const m = run.m;
// On past the movie's end, the game playing by itself: 8-4's princess (STATUS §15).
const end = Number(process.env.END ?? run.pads.length - 1 + 1200);
const kinds = new Map<string, Kind>();
const hex = (v: number) => v.toString(16).padStart(2, '0');
const ppu = m.ppu as unknown as { palette: Uint8Array };

/**
 * Who drew each entry of the sprite page: the enemy drawer `$E87D` (reached by `JSR` at `$C8EB` and
 * `JMP` at `$C8DD`) draws slot `$08`; an entry written while it runs (down its own calls, the stack
 * deeper than at its start) is that slot's. -1: drawn by something else (the player, the fire bars,
 * the platforms), or not written this frame.
 */
const owner = new Int8Array(64).fill(-1);
let drawing = -1;
let drawSp = 0;
const cpuRegs = m.cpu as unknown as { s: number };
let loaded = 0;
m.hooks.exec = (pc) => {
  if (pc === 0x9c22) loaded = m.ram[0x750] & 0x7f;
  if (drawing >= 0 && cpuRegs.s > drawSp) drawing = -1;
  if (pc === 0xe87d) {
    drawing = m.ram[0x08];
    drawSp = cpuRegs.s;
    if (drawing < 6) drawnBy[drawing] = 1;
  }
};
/** The slots the enemy drawer ran for since the page was last sent. */
const drawnBy = new Uint8Array(6);
/** What the NMI sent: the sprite page and who drew it, the slots' offsets, kinds and flags, the palette. */
let sent: {
  drawnBy: Uint8Array;
  page: Uint8Array;
  owner: Int8Array;
  offs: Uint8Array;
  kind: Uint8Array;
  flag: Uint8Array;
  pal: Uint8Array;
  sx: number[];
  sy: number[];
  /** Mario: his screen x `$03AD`, y `$CE`, his sprites' offset `$06E4`, his state `$0756`. */
  hero: { x: number; y: number; off: number; status: number };
  /** The power-up's type `$39` (STATUS §13). */
  power: number;
} | null = null;
m.hooks.write = (a, v) => {
  if (a >= 0x200 && a < 0x300) owner[(a - 0x200) >> 2] = drawing;
  if (a === 0x4014 && v === 2) {
    sent = {
      drawnBy: drawnBy.slice(),
      owner: owner.slice(),
      page: m.ram.slice(0x200, 0x300),
      offs: m.ram.slice(0x6e5, 0x6eb),
      kind: m.ram.slice(0x16, 0x1c),
      flag: m.ram.slice(0x0f, 0x15),
      pal: ppu.palette.slice(),
      // Each slot's place on screen (its x less the camera, its y).
      sx: [0, 1, 2, 3, 4, 5].map((i) => m.ram[0x6e + i] * 256 + m.ram[0x87 + i] - (m.ram[0x71a] * 256 + m.ram[0x71c])),
      sy: [0, 1, 2, 3, 4, 5].map((i) => m.ram[0xcf + i]),
      hero: { x: m.ram[0x3ad], y: m.ram[0xce], off: m.ram[0x6e4], status: m.ram[0x756] },
      power: m.ram[0x39],
    };
    drawnBy.fill(0);
  }
};

/** How far from a slot's place the sprites of what the enemy drawer does not draw may lie:
 * the fire bars turn round their block (`$1B-$1F`), a platform is 3-6 sprites wide (`$24-$2C`). */
function box(kind: number): [number, number, number, number] {
  if (kind >= 0x1b && kind <= 0x1f) return [-56, 56, -56, 56];
  if (kind >= 0x24 && kind <= 0x2c) return [-8, 56, -8, 16];
  return [-8, 24, -8, 40];
}

/** The floating score's tiles (10-8000 and 1UP, `$F6-$FB $FD $FE`): drawn in a slot's six entries
 * after a stomp (`src/experiments/slot-sprites.ts 35726`), not the slot's own. */
const SCORE = new Set([0xf6, 0xf7, 0xf8, 0xf9, 0xfa, 0xfb, 0xfd, 0xfe]);

/** The slots' six sprites each of the page sent, drawn (8 × 8 sprites, patterns at $0000): only
 * those near the slot's own place and not the floating score. */
function drawSlot(slots: number[]): Best | null {
  if (!sent) return null;
  const { page, offs, pal, sx, sy } = sent;
  const list: number[] = [];
  for (const s of slots) {
    // The entries the enemy drawer wrote for the slot; for what it does not draw, the slot's six.
    const own = [...Array(64).keys()].filter((i) => sent!.owner[i] === s && page[i * 4] < 0xef);
    if (own.length) {
      for (const i of own) if (!SCORE.has(page[i * 4 + 1])) list.push(i);
      continue;
    }
    // The drawer ran for it and drew nothing on screen: nothing of it is there.
    if (sent.drawnBy[s]) continue;
    const [x0b, x1b, y0b, y1b] = box(sent.kind[s]);
    for (let k = 0; k < 6; k++) {
      const i = (offs[s] >> 2) + k;
      if (i >= 64 || page[i * 4] >= 0xef || SCORE.has(page[i * 4 + 1])) continue;
      const dx = page[i * 4 + 3] - sx[s];
      const dy = page[i * 4] + 1 - sy[s];
      if (dx < x0b || dx > x1b || dy < y0b || dy > y1b) continue;
      list.push(i);
    }
  }
  return paint(list, sx[slots[0]], sy[slots[0]]);
}

/** Mario's sprites of the page sent (eight entries from `$06E4`, near his place), drawn. */
function drawHero(): Best | null {
  if (!sent) return null;
  const { page, hero } = sent;
  const list: number[] = [];
  for (let n = 0; n < 8; n++) {
    const i = (hero.off >> 2) + n;
    if (i >= 64 || page[i * 4] >= 0xef || SCORE.has(page[i * 4 + 1])) continue;
    const dx = page[i * 4 + 3] - hero.x;
    const dy = page[i * 4] + 1 - hero.y;
    if (dx < -8 || dx > 24 || dy < -8 || dy > 40) continue;
    list.push(i);
  }
  return paint(list, hero.x, hero.y);
}

function paint(list: number[], refX: number, refY: number): Best | null {
  if (!sent || !list.length) return null;
  const { page, pal } = sent;
  const xs = list.map((i) => page[i * 4 + 3]);
  const ys = list.map((i) => page[i * 4] + 1);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  const w = Math.max(...xs) + 8 - x0;
  const h = Math.max(...ys) + 8 - y0;
  if (w > 64 || h > 64) return null;
  const px = new Uint32Array(w * h).fill(TRANSPARENT);
  let drawn = 0;
  for (const i of [...list].reverse()) {
    const [y, tile, attr, x] = [page[i * 4] + 1, page[i * 4 + 1], page[i * 4 + 2], page[i * 4 + 3]];
    for (let r = 0; r < 8; r++) {
      const row = attr & 0x80 ? 7 - r : r;
      const lo = chr[tile * 16 + row];
      const hi = chr[tile * 16 + row + 8];
      for (let c = 0; c < 8; c++) {
        const bit = attr & 0x40 ? c : 7 - c;
        const v = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
        if (v) {
          px[(y - y0 + r) * w + x - x0 + c] = NES_RGB[pal[0x10 + (attr & 3) * 4 + v] & 0x3f];
          drawn++;
        }
      }
    }
  }
  if (!drawn) return null;
  // A pose upside down (stomped, falling off) counts half.
  const flipped = list.some((i) => page[i * 4 + 2] & 0x80);
  const tiles = list.map((i) => `${hex(page[i * 4 + 1])}@${page[i * 4 + 3] - refX},${page[i * 4] + 1 - refY}`).join(' ');
  // Cut to what is drawn (blank sprites widen the box: small Mario's empty top half).
  let l = w, t = h, rr = -1, b = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (px[y * w + x] === TRANSPARENT) continue;
      l = Math.min(l, x);
      rr = Math.max(rr, x);
      t = Math.min(t, y);
      b = Math.max(b, y);
    }
  }
  const cw = rr - l + 1;
  const ch = b - t + 1;
  const cut = new Uint32Array(cw * ch);
  for (let y = 0; y < ch; y++) cut.set(px.subarray((t + y) * w + l, (t + y) * w + l + cw), y * cw);
  // A frame on the ground (an area of type 1) counts more: the colours one knows the thing by.
  const ground = ((loaded >> 5) & 3) === 1 ? 1.5 : 1;
  return {
    frame: 0,
    score: drawn * (flipped ? 0.5 : 1) * ground,
    pixels: cut,
    w: cw,
    h: ch,
    tiles,
    dx: x0 + l - refX,
    dy: y0 + t - refY,
  };
}

const picks = new Map(
  (process.env.PICK ?? '')
    .split(',')
    .filter(Boolean)
    .map((p) => [p.split(':')[0], Number(p.split(':')[1])] as const),
);
/** A slot's row: the power-up by its type, the one saved by the world (Toad; the princess in 8). */
const keyOf = (t: number, power: number, world: number) =>
  t === 0x2e ? `i${power & 3}` : t === 0x35 ? (world === 7 ? 't35p' : 't35') : `t${hex(t)}`;
function kindOf(id: string, type: number, f: number) {
  let k = kinds.get(id);
  if (!k) kinds.set(id, (k = { id, type, count: 0, levels: new Set(), worlds: new Set(), first: f, best: null, offsets: new Map() }));
  return k;
}
const bornKey = new Array<string>(6).fill('');
for (const [id, f] of Object.entries(PICKS)) if (!picks.has(id)) picks.set(id, f);
const wasFlag = new Uint8Array(6);
const bornAs = new Int16Array(6).fill(-1);
for (let f = 1; f <= end; f++) {
  run.to(f);
  const r = m.ram;
  const level = r[0x75f] * 4 + r[0x75c] + 1;
  // The game (`$0770` 1) or its victory after a castle's axe (2: the room after Bowser, Toad or the
  // princess in it — `runs/toad-debug.ts`), not the title.
  const inPlay = r[0x770] === 1 || r[0x770] === 2;
  for (let s = 0; s < 6; s++) {
    const flag = r[0x0f + s];
    // A birth: the flag set; or the one saved put into Bowser's slot, its flag never cleared.
    const saved = flag && r[0x16 + s] === 0x35 && bornAs[s] !== 0x35;
    if (inPlay && flag && (!wasFlag[s] || saved)) {
      const t = r[0x16 + s];
      const k = kindOf(keyOf(t, r[0x39], r[0x75f]), t, f);
      k.count++;
      k.levels.add(level);
      k.worlds.add(r[0x75f] + 1);
      bornAs[s] = t;
      bornKey[s] = k.id;
      const x = r[0x6e + s] * 256 + r[0x87 + s];
      const e = enemies(loaded).find((q) => q.kind === 'enemy' && q.type === t && Math.abs(q.x - x) < 24);
      if (e && e.kind === 'enemy') {
        const key = `${x - e.x},${r[0xcf + s] - e.y}`;
        k.offsets.set(key, (k.offsets.get(key) ?? 0) + 1);
      }
    }
    wasFlag[s] = flag;
  }
  // Mario, by his state `$0756` (0 small, 1 big, 2 fire).
  if (inPlay && r[0xb5] === 1) {
    const h = kindOf(`h${r[0x756]}`, -1, f);
    h.levels.add(level);
    h.worlds.add(r[0x75f] + 1);
  }
  // The picture: the slots as the page sent this frame holds them.
  if (!inPlay || !sent || !(m.lineMask[120] & 0x10)) continue;
  // Mario's picture on frames of a level (`$0772 = 3`, the player's routine `$0E = 8`), not the
  // world card's small Mario.
  if (r[0x772] === 3 && r[0x0e] === 8) {
    const h = kinds.get(`h${sent.hero.status}`);
    const pick = h && picks.get(h.id);
    // A frame chosen: the first from it on that gives a picture, kept.
    if (h && (pick === undefined || (f >= pick && h.best?.score !== 1e9))) {
      const b = drawHero();
      if (b && (pick !== undefined || !h.best || b.score > h.best.score)) h.best = { ...b, score: pick !== undefined ? 1e9 : b.score, frame: f };
    }
  }
  for (let s = 0; s < 6; s++) {
    // Only a slot still the kind it was born as (a paratroopa stomped turns into a koopa, `$0E` →
    // `$00`, its wings still drawn on that frame).
    if (!sent.flag[s] || sent.kind[s] !== bornAs[s]) continue;
    const k = kinds.get(bornKey[s]);
    if (!k) continue;
    const pick = picks.get(k.id);
    if (pick !== undefined && (f < pick || k.best?.score === 1e9)) continue;
    // Bowser is drawn from more than one slot: all his are one picture.
    const b = drawSlot(k.type === 0x2d ? [0, 1, 2, 3, 4, 5].filter((q) => sent!.flag[q] && sent!.kind[q] === 0x2d) : [s]);
    if (b && (pick !== undefined || !k.best || b.score > k.best.score)) k.best = { ...b, score: pick !== undefined ? 1e9 : b.score, frame: f };
  }
  if (f % 10000 === 0) console.error(`frame ${f}`);
}

const label = (n: number) => `${((n - 1) >> 2) + 1}-${((n - 1) & 3) + 1}`;
mkdirSync('out/levels/kinds', { recursive: true });
const objects = [];
for (const k of [...kinds.values()].sort((a, b) => a.id.localeCompare(b.id))) {
  const id = k.id;
  const img = k.best ? `kinds/${id}.png` : null;
  if (k.best) {
    writeFileSync(`out/levels/${img}`, encodePng(k.best.pixels, k.best.w, k.best.h, 1));
    // The same pixels raw (0xRRGGBB, or TRANSPARENT), for the objects layer (objects.ts).
    writeFileSync(`out/levels/kinds/${id}.rgba`, new Uint8Array(k.best.pixels.buffer));
  }
  const levels = [...k.levels].sort((a, b) => a - b);
  const hero = k.type < 0;
  objects.push({
    kind: k.type,
    id: hero ? id : k.type === 0x2e || k.type === 0x35 ? `$${hex(k.type)} ${id}` : `$${hex(k.type)}`,
    name: NAMES[id] ?? `kind $${hex(k.type)}`,
    // Nothing here is bought or sold (xrom's table shows a worth column only where one is).
    worth: null,
    group: GROUPS[id] ?? 'other',
    // Mario is not brought: he is played.
    count: hero ? null : k.count,
    sections: [...k.worlds].sort((a, b) => a - b),
    levels: levels.map(label),
    note: `first on frame ${k.first}${k.best ? `, drawn from frame ${k.best.frame}` : ', never drawn whole'}`,
    img,
    w: k.best?.w ?? 0,
    h: k.best?.h ?? 0,
    // The picture's top-left from the slot's place, and the slot's place from its entry (the most
    // frequent; none for what the enemy data does not put).
    pic: k.best ? [k.best.dx, k.best.dy] : null,
    place: [...k.offsets].sort((a, b) => b[1] - a[1])[0]?.[0].split(',').map(Number) ?? null,
  });
  if (process.env.TILES) console.log(`  tiles ${id}: ${k.best?.tiles}`);
  console.log(`${id} ${NAMES[id] ?? '?'}: ${k.count} in ${levels.map(label).join(' ')}; ${k.best ? `${k.best.w}×${k.best.h} from frame ${k.best.frame}` : 'no picture'}`);
}
writeFileSync('out/levels/kinds.json', JSON.stringify({ words: WORDS, objects }, null, 1));
