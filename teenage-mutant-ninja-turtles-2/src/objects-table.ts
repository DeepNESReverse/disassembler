/**
 * Every kind of object of the game, one picture a kind, with its group, how many the scripts send
 * and in which scenes, for xrom's Objects chapter (STATUS §9): out/levels/kinds.json and
 * out/levels/kinds/<id>.png; and each kind's picture against its slot (out/levels/kind-boxes.json).
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 *
 * A kind is the slot's `$0424,X` (src/objects.ts), slots 4-17. Slot 0 is Donatello (its "kind" his
 * state: walking, jumping, hitting), slot 1 his shadow: one row, the hero.
 *
 * The pictures are read off the run with no guessing by place: the sprite loop `$CE07`-`$CE95` takes
 * the slots in the order `$C6`, and for each calls the drawer `$CED6` (at `$CE87`, the slot in `$0B`).
 * So a sprite of the page `$0200` belongs to whoever's drawer last wrote its tile. The page is taken
 * as the NMI sends it (`$4014` = 2) and drawn with the next frame's CHR banks line by line and its
 * sprite colours.
 *
 * Per kind the commonest set of sprites, among the common ones (a fifth of the commonest) the
 * fullest, wholly on the field and not faded. Named by NAMES (read off the pictures).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { scriptOf } from './objects.ts';
import { LEVELS, pageOf } from './maps.ts';
import { Run } from './run.ts';
import { FIELD, FIELD_TOP } from './take-pack-layout.ts';

export const HERO = -1;
const SLOTS = 18;
const FIRST = 4;

/** What the scripts place or send: per kind its count and the scenes (page levels). */
const placed = new Map<number, { n: number; levels: Set<number> }>();
for (let s = 0; s < 12; s++) {
  for (const e of scriptOf(s)) {
    for (const [k, n] of [[e.kind, 1], ...(e.sends !== null ? [[e.sends, e.count]] : [])] as [number, number][]) {
      const w = placed.get(k) ?? { n: 0, levels: new Set<number>() };
      w.n += n;
      w.levels.add(pageOf(s));
      placed.set(k, w);
    }
  }
}

const run = new Run();
const m = run.m;
const chr = m.cart.chr;
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number; mask: number; palette: Uint8Array };

/** Whose drawer is laying sprites now (a slot, or -2 for none), and who laid each sprite. */
let drawing = -2;
const owner = new Int8Array(64).fill(-2);
interface Sent { oam: Uint8Array; owner: Int8Array; kinds: number[]; xs: number[]; ys: number[]; camera: number; level: number }
let pending: Sent | null = null;
let current: Sent | null = null;
m.hooks.exec = (p) => {
  if (p === 0xce87) drawing = m.ram[0x0b];
  else if (p === 0xce8a || p === 0xce95) drawing = -2;
};
m.hooks.write = (a, v) => {
  if (a >= 0x200 && a < 0x300 && (a & 3) === 1) owner[(a - 0x200) >> 2] = drawing;
  else if (a === 0x4014 && v === 2) {
    const r = m.ram;
    pending = {
      oam: r.slice(0x200, 0x300),
      owner: owner.slice(),
      kinds: [...Array(SLOTS)].map((_, s) => (s === 0 ? HERO : s < FIRST ? -2 : r[0x424 + s] || -2)),
      xs: [...Array(SLOTS)].map((_, s) => r[0x47e + s]),
      ys: [...Array(SLOTS)].map((_, s) => r[0x4a2 + s]),
      camera: (r[0xb4] << 8) | r[0xb1],
      level: r[0x42] < 12 ? pageOf(r[0x42]) : 0,
    };
  }
};
const lineBanks: number[][] = [];
let sprPal: number[] = [];
let ctrl = 0;
let mask = 0;
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  if (line === 0) current = pending;
  scanline(line);
  if (line < 240) lineBanks[line] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (mapper.chrAt(i * 0x400) >> 10) & 0xff);
  if (line === 140) {
    sprPal = [...ppu.palette.subarray(16, 32)];
    ctrl = ppu.ctrl;
    mask = ppu.mask;
  }
};

/** A sprite: x, y (from the picture's top-left), tile, attributes, the 8 CHR banks of its line. */
type Sprite = [number, number, number, number, number[]];
interface Look { sprites: Sprite[]; palette: number[]; tall: boolean; table: number; n: number; frame: number; level: number; ox: number; oy: number }
const seen = new Map<number, Map<string, Look>>();
const levelsSeen = new Map<number, Set<number>>();
const inSlot = new Map<number, number>();
const drawn = new Map<number, number>();
const dark = (c: number) => (c & 0x0f) >= 0x0e || c === 0x0d;
const end = Number(process.env.END ?? run.pads.length - 1);
for (let f = Number(process.env.FROM ?? 300); f <= end; f++) {
  run.to(f);
  const s = current;
  if (!s || !s.level || !(mask & 0x10)) continue;
  for (const k of s.kinds) if (k !== -2) inSlot.set(k, (inSlot.get(k) ?? 0) + 1);
  const per = new Map<number, Sprite[]>();
  for (let i = 0; i < 64; i++) {
    const o = s.owner[i];
    const y = s.oam[i * 4] + 1;
    if (o < 0 || s.oam[i * 4] >= 0xef) continue;
    (per.get(o) ?? per.set(o, []).get(o)!).push([s.oam[i * 4 + 3], y, s.oam[i * 4 + 1], s.oam[i * 4 + 2], lineBanks[Math.min(y, 239)]]);
  }
  for (const [o, sprites] of per) {
    const kind = s.kinds[o];
    if (kind === -2) continue;
    (levelsSeen.get(kind) ?? levelsSeen.set(kind, new Set()).get(kind)!).add(s.level);
    drawn.set(kind, (drawn.get(kind) ?? 0) + 1);
    const tall = (ctrl & 0x20) !== 0;
    const height = tall ? 16 : 8;
    if (sprites.some((p) => p[0] < 8 || p[0] > 248 || p[1] < FIELD_TOP || p[1] + height > FIELD_TOP + FIELD)) continue;
    if (sprites.every((p) => [1, 2, 3].every((c) => dark(sprPal[(p[3] & 3) * 4 + c])))) continue;
    const ax = Math.min(...sprites.map((p) => p[0]));
    const ay = Math.min(...sprites.map((p) => p[1]));
    const rel = sprites.map(([x, y, t, a, b]) => [x - ax, y - ay, t, a, b] as Sprite).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const key = JSON.stringify(rel) + rel.map((p) => sprPal.slice((p[3] & 3) * 4, (p[3] & 3) * 4 + 4).join('.')).join('|');
    if (!seen.has(kind)) seen.set(kind, new Map());
    const v = seen.get(kind)!.get(key) ?? { sprites: rel, palette: sprPal, tall, table: ctrl & 0x08 ? 0x1000 : 0, n: 0, frame: f, level: s.level, ox: ax - s.xs[o], oy: ay - s.ys[o] };
    v.n++;
    seen.get(kind)!.set(key, v);
  }
  if (f % 10000 === 0) console.log(`frame ${f}`);
}

mkdirSync('out/levels/kinds', { recursive: true });
function draw(look: Look, file: string) {
  const height = look.tall ? 16 : 8;
  const w = Math.max(...look.sprites.map((p) => p[0])) + 8;
  const h = Math.max(...look.sprites.map((p) => p[1])) + height;
  const px = new Array(w * h).fill(-1);
  for (const [dx, dy, tile, attr, banks] of [...look.sprites].reverse()) {
    const at = (a: number) => chr[banks[(a >> 10) & 7] * 0x400 + (a & 0x3ff)];
    for (let r = 0; r < height; r++) {
      let row = attr & 0x80 ? height - 1 - r : r;
      let base: number;
      if (look.tall) {
        base = ((tile & 1) << 12) | ((tile & 0xfe) << 4);
        if (row >= 8) (base += 16), (row -= 8);
      } else base = look.table | (tile << 4);
      const lo = at(base + row);
      const hi = at(base + row + 8);
      for (let j = 0; j < 8; j++) {
        const bit = attr & 0x40 ? j : 7 - j;
        const c = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
        if (c && dy + r < h) px[(dy + r) * w + dx + j] = NES_RGB[look.palette[(attr & 3) * 4 + c] & 0x3f];
      }
    }
  }
  if (px.every((c) => c === -1)) return null;
  writeFileSync(file, encodePng(px, w, h, 1));
  return { w, h };
}

/** The names, read off the pictures in place. [name, group, note]. */
export const NAMES: Record<number, [string, string, string?]> = {
  0x01: ['shadow', 'other', 'under a Foot soldier'],
  0x02: ['blue Foot soldier', 'enemy', 'the commonest: the generators send it in every scene'],
  0x03: ['blue Foot soldier', 'enemy'],
  0x04: ['red Foot soldier', 'enemy'],
  0x05: ['purple Foot soldier, sliding', 'enemy'],
  0x06: ['white Foot soldier with a sword', 'enemy'],
  0x07: ['yellow Foot soldier', 'enemy'],
  0x08: ['Foot soldier with a hammer', 'enemy'],
  0x09: ['purple Foot soldier, crawling', 'enemy'],
  0x0a: ['green walking robot', 'enemy'],
  0x0b: ['purple Foot soldier', 'enemy'],
  0x0c: ['Foot soldier with a manhole cover', 'enemy', 'the sewers'],
  0x0d: ['Foot soldier with a load over his head', 'enemy', 'the road'],
  0x0e: ['red Foot soldier, sliding', 'enemy', 'the highway'],
  0x0f: ['yellow Foot soldier', 'enemy', 'the highway'],
  0x10: ['Foot soldier on a motorbike', 'enemy', 'the road'],
  0x11: ['Foot soldier with a tyre', 'enemy', 'the road'],
  0x12: ['light blue Foot soldier', 'enemy', 'the snowy streets'],
  0x15: ['thrown knife', 'shot'],
  0x18: ['boomerang', 'shot', 'the factory'],
  0x1b: ['thrown stick', 'shot', 'the streets'],
  0x1c: ['manhole cover', 'shot', 'thrown by $0C'],
  0x1d: ['explosion', 'other'],
  0x20: ['motorbike', 'hazard', 'left by $10'],
  0x21: ['rolling tyre', 'shot', 'thrown by $11'],
  0x30: ['shadow', 'other'],
  0x32: ['small white robot', 'enemy', 'three at the burning building’s end'],
  0x35: ['explosion', 'other'],
  0x36: ['green flyer', 'enemy', 'the highway: four in its script'],
  0x37: ['shadow', 'other'],
  0x3a: ['explosion', 'other'],
  0x3b: ['white tiger', 'boss', 'the dojo: two in its script'],
  0x3c: ['beam', 'shot'],
  0x3d: ['flame', 'shot'],
  0x3e: ['blades', 'shot', 'the dojo'],
  0x40: ['brown armoured machine', 'enemy', 'the factory'],
  0x49: ['snowman', 'hazard', 'the snowy streets'],
  0x4a: ['shadow', 'other'],
  0x4d: ['green ninja', 'enemy', 'the dojo'],
  0x4e: ['shadow', 'other'],
  0x50: ['white post', 'other'],
  0x51: ['Rocksteady', 'boss', 'the rhino with a gun, in April’s apartment'],
  0x53: ['Bebop', 'boss', 'the warthog with a gun, at the streets’ end'],
  0x55: ['the sewers’ boss', 'boss', 'a man in a walking machine'],
  0x56: ['shadow', 'other'],
  0x57: ['the car park’s boss', 'boss', 'a mutant with a net'],
  0x58: ['shadow', 'other'],
  0x59: ['spark', 'other'],
  0x5a: ['explosion', 'other'],
  0x5b: ['shadow', 'other'],
  0x5c: ['laser shot', 'shot'],
  0x5e: ['the factory’s boss', 'boss', 'a soldier in green armour with a gun'],
  0x60: ['fireball', 'shot'],
  0x61: ['explosion', 'other'],
  0x62: ['the Technodrome’s boss', 'boss', 'a red armoured mutant'],
  0x67: ['the muscle man', 'boss', 'Shredder’s room, before Shredder'],
  0x69: ['ball of light', 'shot'],
  0x6a: ['spark', 'other'],
  0x6b: ['“I’m invincible!”', 'other', 'Shredder’s words'],
  0x6c: ['shadow', 'other'],
  0x6d: ['Shredder', 'boss', 'the last fight'],
  0x6f: ['small spark', 'other'],
  0x70: ['ninja with a scythe', 'enemy'],
  0x73: ['explosion', 'other', 'the dojo'],
  0x74: ['small blade', 'shot'],
  0x75: ['the snowy streets’ boss', 'boss', 'a man in blue armour'],
  0x76: ['ball of lightning', 'shot', 'the snowy streets'],
  0x81: ['black ball', 'shot', 'the burning building'],
  0x83: ['stick with a blue end', 'hazard', 'the streets'],
  0x86: ['rocket', 'shot', 'the sewers'],
  0x87: ['traffic cone', 'hazard', 'the car park'],
  0x88: ['rake', 'hazard', 'the car park'],
  0x89: ['small flame', 'hazard'],
  0x8a: ['explosion', 'other'],
  0x8b: ['pizza', 'gear', 'the scripts place five'],
  0x8c: ['woman on a skateboard', 'other', 'the streets'],
  0x92: ['tall pole', 'hazard'],
  0x95: ['laser bolts', 'shot'],
  0x96: ['metal arm', 'hazard', 'the Technodrome'],
  0x97: ['jet of steam', 'hazard', 'the Technodrome'],
  0x9c: ['black ball', 'shot', 'the Technodrome'],
  0x9f: ['torch', 'hazard', 'the dojo'],
  0xa1: ['bamboo spike', 'hazard', 'the dojo'],
  0xa3: ['ball of lightning', 'shot', 'the snowy streets'],
  0xa7: ['shadow', 'other'],
  0xa8: ['splash', 'other', 'the sewers'],
  0xb0: ['falling door', 'hazard', 'the burning building'],
  0xb3: ['rubble', 'other', 'the streets: a wall breaks'],
  0xb4: ['Foot soldier through a wall', 'enemy', 'the streets'],
  0xb5: ['dust', 'other'],
  0xb6: ['Foot soldier out of a window', 'enemy'],
  0xb7: ['falling Pizza Hut sign', 'hazard', 'the streets'],
  0xb8: ['falling Pizza Hut sign', 'hazard', 'the streets'],
  0xb9: ['yellow Foot soldier, crouching', 'enemy', 'the streets'],
  0xbc: ['purple Foot soldier', 'enemy'],
};

const all = new Set([...placed.keys(), ...seen.keys()]);
const raw: Record<string, unknown>[] = [];
const missing: string[] = [];
const hex = (k: number) => k.toString(16).toUpperCase().padStart(2, '0');
for (const kind of [...all].sort((a, b) => a - b)) {
  const ways = [...(seen.get(kind)?.values() ?? [])].sort((a, b) => b.n - a.n);
  const id = kind === HERO ? 'hero' : `$${hex(kind)}`;
  const where = placed.get(kind);
  const levels = [...new Set([...(where?.levels ?? []), ...(levelsSeen.get(kind) ?? [])])].sort((a, b) => a - b);
  if (!ways.length) {
    missing.push(`${id} (${inSlot.get(kind) ?? 0} frames in a slot, ${drawn.get(kind) ?? 0} drawn, in the scripts ${where?.n ?? 0})`);
    continue;
  }
  const best = ways.filter((w) => w.n >= ways[0].n * 0.2).sort((a, b) => b.sprites.length - a.sprites.length || b.n - a.n);
  const file = `kinds/${kind === HERO ? 'hero' : hex(kind).toLowerCase()}.png`;
  let look = best[0];
  let size = null;
  for (const v of [...best, ...ways]) if ((size = draw((look = v), `out/levels/${file}`))) break;
  if (!size) {
    missing.push(`${id} (draws empty)`);
    continue;
  }
  raw.push({ kind, id, count: where?.n ?? null, inSlot: inSlot.get(kind) ?? 0, drawn: drawn.get(kind) ?? 0, levels, img: file, ...size, frame: look.frame, ox: look.ox, oy: look.oy, looks: ways.length, sprites: look.sprites.length });
  console.log(`${id}: ${look.sprites.length} sprites, ${look.n} of ${ways.reduce((t, v) => t + v.n, 0)} frames (frame ${look.frame}), ${size.w} × ${size.h} at ${look.ox},${look.oy}, scripts ${where?.n ?? '-'}, levels ${levels.join(' ')}`);
}
mkdirSync('runs', { recursive: true });
writeFileSync('runs/kinds-raw.json', JSON.stringify(raw, null, 1) + '\n');
/** What xrom's Objects chapter shows (T2's and RoboCop 3's kinds.json). */
const WORDS = {
  intro:
    'Everything the game sends at the turtles, kind by kind, read from the cartridge and drawn as the game draws it. The id is the kind in the object’s slot ($0424 in the RAM): each scene’s script places the bosses, the obstacles and the generators, and the generators send the Foot soldiers.',
  place: 'in the scripts',
  where: 'scene',
  groups: {
    hero: 'The player: Donatello in the run.',
    boss: 'The bosses at the scenes’ ends.',
    enemy: 'The Foot soldiers and the rest the generators send.',
    shot: 'Thrown or fired at the turtles.',
    gear: 'What the turtles pick up.',
    hazard: 'Things in the way.',
    other: 'The rest.',
  },
};
const KEEP = ['kind', 'id', 'name', 'group', 'item', 'worth', 'count', 'sections', 'note', 'img', 'w', 'h'];
/** The game's own scene (its cards, maps.ts) of each page level: maps 1-2 Scene 1, … 11-12 Scene 7. */
const GAME_SCENE = [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 6, 7, 7];
const rows = raw.map((r) => {
  const [name, group, note] = r.kind === HERO ? ['Donatello', 'hero', 'slot 0, his shadow in slot 1; not in the scripts'] : NAMES[r.kind as number] ?? [`object ${r.id}`, 'other'];
  return { ...r, name, group, item: group === 'gear', worth: null, ...(note ? { note } : {}), sections: [...new Set((r.levels as number[]).map((l) => GAME_SCENE[l]))] };
});
const order = ['hero', 'boss', 'enemy', 'shot', 'gear', 'hazard', 'other'];
rows.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || (a.kind as number) - (b.kind as number));
writeFileSync('out/levels/kinds.json', JSON.stringify({ words: WORDS, objects: rows.map((o) => Object.fromEntries(KEEP.filter((k) => k in o).map((k) => [k, (o as Record<string, unknown>)[k]]))) }) + '\n');
writeFileSync('out/levels/kind-boxes.json', JSON.stringify(Object.fromEntries(raw.map((r) => [r.kind, { img: r.img, w: r.w, h: r.h, ox: r.ox, oy: r.oy }]))) + '\n');
console.log(`${raw.length} kinds drawn${missing.length ? `; never drawn whole:\n  ${missing.join('\n  ')}` : ''}`);
