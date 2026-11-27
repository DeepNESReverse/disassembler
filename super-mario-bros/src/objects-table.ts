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
 * the frame of play with the most of the slot's drawn pixels is kept, a standing pose (taller than
 * wide) counting double (`PICK=<id>:<frame>,…` puts a frame of one's own choosing instead).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { TRANSPARENT } from '../libs/nes/src/ppu.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { Run } from './run.ts';
import { chr } from './level.ts';
import { enemies } from './enemies.ts';
import { GROUPS, NAMES, WORDS } from './kind-names.ts';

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
  type: number;
  count: number;
  levels: Set<number>;
  first: number;
  best: Best | null;
  /** Where a slot of it is born, less its enemy-data entry's x and y: every birth with an entry of
   * its kind within 24 px of it (`$C1AE`: the entry's page and x; its row × 16). */
  offsets: Map<string, number>;
}

const run = new Run();
const m = run.m;
const end = Number(process.env.END ?? run.pads.length - 1);
const kinds = new Map<number, Kind>();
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
  if (!list.length) return null;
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
  const tiles = list.map((i) => `${hex(page[i * 4 + 1])}@${page[i * 4 + 3] - sx[slots[0]]},${page[i * 4] + 1 - sy[slots[0]]}`).join(' ');
  return { frame: 0, score: drawn * (h >= w ? 2 : 1) * (flipped ? 0.5 : 1), pixels: px, w, h, tiles, dx: x0 - sx[slots[0]], dy: y0 - sy[slots[0]] };
}

const picks = new Map(
  (process.env.PICK ?? '')
    .split(',')
    .filter(Boolean)
    .map((p) => [parseInt(p.split(':')[0], 16), Number(p.split(':')[1])] as const),
);
const wasFlag = new Uint8Array(6);
const bornAs = new Int16Array(6).fill(-1);
for (let f = 1; f <= end; f++) {
  run.to(f);
  const r = m.ram;
  const level = r[0x75f] * 4 + r[0x75c] + 1;
  const inPlay = r[0x770] === 1 && r[0x772] === 3;
  for (let s = 0; s < 6; s++) {
    const flag = r[0x0f + s];
    if (inPlay && flag && !wasFlag[s]) {
      const t = r[0x16 + s];
      let k = kinds.get(t);
      if (!k) kinds.set(t, (k = { type: t, count: 0, levels: new Set(), first: f, best: null, offsets: new Map() }));
      k.count++;
      k.levels.add(level);
      bornAs[s] = t;
      const x = r[0x6e + s] * 256 + r[0x87 + s];
      const e = enemies(loaded).find((q) => q.kind === 'enemy' && q.type === t && Math.abs(q.x - x) < 24);
      if (e && e.kind === 'enemy') {
        const key = `${x - e.x},${r[0xcf + s] - e.y}`;
        k.offsets.set(key, (k.offsets.get(key) ?? 0) + 1);
      }
    }
    wasFlag[s] = flag;
  }
  // The picture: the slots as the page sent this frame holds them.
  if (!inPlay || !sent || !(m.lineMask[120] & 0x10)) continue;
  for (let s = 0; s < 6; s++) {
    // Only a slot still the kind it was born as (a paratroopa stomped turns into a koopa, `$0E` →
    // `$00`, its wings still drawn on that frame).
    if (!sent.flag[s] || sent.kind[s] !== bornAs[s]) continue;
    const k = kinds.get(sent.kind[s]);
    if (!k) continue;
    const pick = picks.get(k.type);
    if (pick !== undefined && pick !== f) continue;
    // Bowser is drawn from more than one slot: all his are one picture.
    const b = drawSlot(k.type === 0x2d ? [0, 1, 2, 3, 4, 5].filter((q) => sent!.flag[q] && sent!.kind[q] === 0x2d) : [s]);
    if (b && (pick === f || !k.best || b.score > k.best.score)) k.best = { ...b, score: pick === f ? 1e9 : b.score, frame: f };
  }
  if (f % 10000 === 0) console.error(`frame ${f}`);
}

const label = (n: number) => `${((n - 1) >> 2) + 1}-${((n - 1) & 3) + 1}`;
mkdirSync('out/levels/kinds', { recursive: true });
const objects = [];
for (const k of [...kinds.values()].sort((a, b) => a.type - b.type)) {
  const id = `t${hex(k.type)}`;
  const img = k.best ? `kinds/${id}.png` : null;
  if (k.best) {
    writeFileSync(`out/levels/${img}`, encodePng(k.best.pixels, k.best.w, k.best.h, 1));
    // The same pixels raw (0xRRGGBB, or TRANSPARENT), for the objects layer (objects.ts).
    writeFileSync(`out/levels/kinds/${id}.rgba`, new Uint8Array(k.best.pixels.buffer));
  }
  const levels = [...k.levels].sort((a, b) => a - b);
  objects.push({
    kind: k.type,
    id,
    name: NAMES[k.type] ?? `kind $${hex(k.type)}`,
    group: GROUPS[k.type] ?? 'other',
    count: k.count,
    sections: levels,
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
  if (process.env.TILES) console.log(`  tiles $${hex(k.type)}: ${k.best?.tiles}`);
  console.log(`$${hex(k.type)} ${NAMES[k.type] ?? '?'}: ${k.count} in ${levels.map(label).join(' ')}; ${k.best ? `${k.best.w}×${k.best.h} from frame ${k.best.frame}` : 'no picture'}`);
}
writeFileSync('out/levels/kinds.json', JSON.stringify({ words: WORDS, objects }, null, 1));
