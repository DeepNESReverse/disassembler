/**
 * Every kind of object of the game, one picture a kind, with its group, how many the lists send
 * and on which levels, for xrom's Objects chapter (STATUS §10): out/levels/kinds.json and
 * out/levels/kinds/<id>.png; and each kind's picture against its slot (out/levels/kind-boxes.json,
 * for the page's layers).
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 *
 * A kind is the slot's `$0327,X` & $7F (src/objects.ts); the hero has no slot.
 *
 * The pictures are read off the run with no guessing by place: the frame's sprite loops (`$FDB8`,
 * `$FDEB`, `$FE1C`: the slots one way or the other, the flicker) call the drawer `$A000` (bank $0C,
 * PRG $18000) with X = the slot, and the hero's drawer is `$8003` (bank $0D, `$FD8F`); `$FD75`
 * clears the rest of the page. So a sprite of the page `$0700` belongs to whoever's drawer last
 * wrote its tile. The page is taken as `$CA8A` sends it (`$4014` = 7) and drawn with the next
 * frame's CHR banks line by line and its sprite colours.
 *
 * Per kind the commonest set of sprites, among the common ones (a fifth of the commonest) the
 * fullest, wholly on the field and not faded. Named by NAMES (read off the pictures).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { mapOf } from './level.ts';
import { scriptOf, STREAMS } from './objects.ts';
import { LEVELS, pageOf } from './maps.ts';
import { Run } from './run.ts';
import { FIELD, FIELD_TOP } from './take-pack-layout.ts';

export const HERO = -1;
const SLOTS = 9;

/** What the lists send: per kind its count in the scripts and the levels (1-7). */
const placed = new Map<number, { n: number; levels: Set<number> }>();
for (let l = 0; l < 7; l++) {
  for (const e of scriptOf(l)) {
    const w = placed.get(e.kind) ?? { n: 0, levels: new Set<number>() };
    w.n += e.count;
    w.levels.add(l + 1);
    placed.set(e.kind, w);
  }
}
const streamKinds = new Set(STREAMS.flat().map((e) => e.kind));

const run = new Run();
const m = run.m;
const chr = m.cart.chr;
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number; mask: number; palette: Uint8Array };

/** Whose drawer is laying sprites now (a slot, HERO, or -2 for none), and who laid each sprite. */
let drawing = -2;
const owner = new Int8Array(64).fill(-2);
const DONE = new Set([0xfdcc, 0xfdff, 0xfe30, 0xfd2d, 0xfd30, 0xfd43, 0xfd46, 0xfd56, 0xfd59, 0xfd5c, 0xfe4f]);
interface Sent { oam: Uint8Array; owner: Int8Array; kinds: number[]; xs: number[]; ys: number[]; camera: number; level: number }
let pending: Sent | null = null;
let current: Sent | null = null;
m.hooks.exec = (p) => {
  if (p === 0xa000 && m.prgOffset(p) === 0x18000) drawing = m.cpu.x / 21;
  else if (p === 0x8003 && m.prgOffset(p) === 0x1a003) drawing = HERO;
  else if (DONE.has(p)) drawing = -2;
};
m.hooks.write = (a, v) => {
  if (a >= 0x700 && a < 0x800 && (a & 3) === 1) owner[(a - 0x700) >> 2] = drawing;
  else if (a === 0x4014 && v === 7) {
    const r = m.ram;
    pending = {
      oam: r.slice(0x700, 0x800),
      owner: owner.slice(),
      kinds: [...Array(SLOTS)].map((_, s) => (r[0x327 + 21 * s] & 0x80 ? r[0x327 + 21 * s] & 0x7f : -2)),
      xs: [...Array(SLOTS)].map((_, s) => r[0x32a + 21 * s] | (r[0x32b + 21 * s] << 8)),
      ys: [...Array(SLOTS)].map((_, s) => r[0x328 + 21 * s]),
      camera: (r[0x203] << 8) | r[0x202],
      level: pageOf(mapOf(r)),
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
  if (line === 100) {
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
for (let f = Number(process.env.FROM ?? 400); f <= end; f++) {
  run.to(f);
  const s = current;
  if (!s || !s.level || !(mask & 0x10)) continue;
  for (const k of s.kinds) if (k >= 0) inSlot.set(k, (inSlot.get(k) ?? 0) + 1);
  const per = new Map<number, Sprite[]>();
  for (let i = 0; i < 64; i++) {
    const o = s.owner[i];
    const y = s.oam[i * 4] + 1;
    if (o === -2 || s.oam[i * 4] >= 0xef) continue;
    (per.get(o) ?? per.set(o, []).get(o)!).push([s.oam[i * 4 + 3], y, s.oam[i * 4 + 1], s.oam[i * 4 + 2], lineBanks[Math.min(y, 239)]]);
  }
  for (const [o, sprites] of per) {
    const kind = o === HERO ? HERO : s.kinds[o];
    if (kind === -2) continue;
    const lv = LEVELS[s.level - 1].level;
    (levelsSeen.get(kind) ?? levelsSeen.set(kind, new Set()).get(kind)!).add(lv === 7 ? 7 : lv + 1);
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
    const slotX = o === HERO ? (m.ram[0x2a7] << 8) | m.ram[0x2a6] : s.xs[o];
    const slotY = o === HERO ? m.ram[0x2a4] : s.ys[o];
    const v = seen.get(kind)!.get(key) ?? { sprites: rel, palette: sprPal, tall, table: ctrl & 0x08 ? 0x1000 : 0, n: 0, frame: f, level: s.level, ox: ax - (slotX - s.camera), oy: ay - slotY };
    v.n++;
    seen.get(kind)!.set(key, v);
  }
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

/** The names, read off the pictures in place; the items' from what taking one does (src/items.ts). [name, group, note]. */
export const NAMES: Record<number, [string, string, string?]> = {
  [HERO]: ['the Bad Dude', 'hero', 'the player — no slot, not in the lists'],
  0x01: ['blue ninja', 'enemy', 'the picture of $05; the second stream’s'],
  0x03: ['blue ninja', 'enemy', 'the picture of $05; the second stream’s'],
  0x04: ['blue ninja', 'enemy', 'the picture of $05; the second stream’s'],
  0x05: ['blue ninja', 'enemy', 'the commonest: the first stream sends it again and again'],
  0x06: ['kind $06', 'enemy', 'six in level 1’s script (entries 3-8), each at a place of its own; the run skips them (`$8B08` takes the script on to entry 11)'],
  0x07: ['blue ninja', 'enemy', 'level 7: six at once, each at a place of its own'],
  0x08: ['red ninja', 'enemy', 'throws stars; most carry an item'],
  0x09: ['red ninja with a pole', 'enemy', 'carries the nunchaku'],
  0x0a: ['crouching red ninja', 'enemy', 'carries the knife'],
  0x0b: ['pillar of fire', 'hazard'],
  0x0c: ['grey ninja', 'enemy'],
  0x0d: ['grey ninja', 'enemy', 'the picture of $0C'],
  0x0e: ['crouching grey ninja', 'enemy'],
  0x0f: ['crawling ninja', 'enemy'],
  0x10: ['leaping grey ninja', 'enemy'],
  0x11: ['ninja with a sword', 'enemy'],
  0x12: ['grey ninja with a sword', 'enemy'],
  0x13: ['kunoichi', 'enemy'],
  0x14: ['acrobat ninja', 'enemy'],
  0x15: ['dog', 'enemy'],
  0x16: ['throwing star', 'shot', 'thrown by the game’s code (`$8439`)'],
  0x17: ['caltrop', 'shot', 'four at a time (`$8521`)'],
  0x18: ['falling shard', 'shot', 'the cave (`$88D9`)'],
  0x19: ['clock', 'gear', 'time + 5 (`$0204`)'],
  0x1a: ['can', 'gear', 'energy + 5, up to 10 (`$02AB`)'],
  0x1b: ['nunchaku', 'gear', 'the weapon: `$02A2` = 1'],
  0x1c: ['knife', 'gear', 'the weapon: `$02A2` = 2'],
  0x1d: ['steel door', 'other', 'level 7’s corridor: a boss comes through it'],
  0x1e: ['steel door', 'other', 'the picture of $1D'],
  0x1f: ['steel door', 'other', 'the picture of $1D'],
  0x20: ['fire-breathing strongman', 'boss', 'level 1'],
  0x21: ['claw ninja', 'boss', 'level 2'],
  0x22: ['green ninja', 'boss', 'level 3: he comes again and again'],
  0x23: ['giant in teal', 'boss', 'on the train, and again in level 7'],
  0x24: ['claw ninja', 'boss', 'level 7’s corridor: the picture of $21'],
  0x25: ['green ninja', 'boss', 'level 7’s corridor: the picture of $22'],
  0x26: ['breath of fire', 'shot', 'the strongman’s and the giant’s'],
  0x27: ['armoured giant', 'boss', 'level 4'],
  0x28: ['chain fighter', 'boss', 'level 5, the train'],
  0x29: ['level 6’s boss', 'boss', 'the run beats it in 4 frames: only a piece of it is drawn'],
  0x2a: ['the Dragon Ninja', 'boss', 'the last fight, on the helicopter'],
  0x2b: ['armoured giant in gold', 'boss', 'level 7’s corridor'],
  0x2c: ['chain fighter', 'boss', 'level 7’s corridor: the picture of $28'],
  0x2d: ['level 7’s last boss before the roof', 'boss', 'never wholly on the field in the run'],
  0x2e: ['chain', 'shot', 'the chain fighters’'],
  0x30: ['leaping green ninja', 'enemy', 'the green ninja’s'],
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
  raw.push({ kind, id, count: where?.n ?? null, stream: streamKinds.has(kind), inSlot: inSlot.get(kind) ?? 0, drawn: drawn.get(kind) ?? 0, levels, img: file, ...size, frame: look.frame, ox: look.ox, oy: look.oy, looks: ways.length, sprites: look.sprites.length });
  console.log(`${id}: ${look.sprites.length} sprites, ${look.n} of ${ways.reduce((t, v) => t + v.n, 0)} frames (frame ${look.frame}), ${size.w} × ${size.h} at ${look.ox},${look.oy}, scripts ${where?.n ?? '-'}${streamKinds.has(kind) ? ' + streams' : ''}, levels ${levels.join(' ')}`);
}
mkdirSync('runs', { recursive: true });
writeFileSync('runs/kinds-raw.json', JSON.stringify(raw, null, 1) + '\n');
/** What xrom's Objects chapter shows (T2's and RoboCop 3's kinds.json). */
const WORDS = {
  intro:
    'Everything the game sends at the Bad Dude, kind by kind, read from the cartridge and drawn as the game draws it. The id is the kind in the object’s slot ($0327 in the RAM): the levels’ scripts name it, and so do two endless streams of ninjas and the game’s own code for the stars, the chains and the items the red ninjas leave.',
  place: 'in the scripts',
  where: 'level',
  groups: {
    hero: 'Not in a slot: the player.',
    boss: 'The bosses at each level’s end, and the line of them in level 7’s corridor.',
    enemy: 'The ninjas, the kunoichi and the dogs.',
    shot: 'Thrown at the Dude.',
    gear: 'What the Dude picks up: the red ninjas leave it where they fall.',
    hazard: 'Fire that rises out of the floor.',
    other: 'The doors the bosses come through.',
  },
};
const KEEP = ['kind', 'id', 'name', 'group', 'item', 'worth', 'count', 'sections', 'note', 'img', 'w', 'h'];
const rows = raw.map((r) => {
  const [name, group, note] = NAMES[r.kind as number] ?? [`object ${r.id}`, 'other'];
  return { ...r, name, group, item: group === 'gear', worth: null, ...(note ? { note } : {}), sections: r.levels };
});
const order = ['hero', 'boss', 'enemy', 'shot', 'gear', 'hazard', 'other'];
rows.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || (a.kind as number) - (b.kind as number));
writeFileSync('out/levels/kinds.json', JSON.stringify({ words: WORDS, objects: rows.map((o) => Object.fromEntries(KEEP.filter((k) => k in o).map((k) => [k, (o as Record<string, unknown>)[k]]))) }) + '\n');
writeFileSync('out/levels/kind-boxes.json', JSON.stringify(Object.fromEntries(raw.map((r) => [r.kind, { img: r.img, w: r.w, h: r.h, ox: r.ox, oy: r.oy }]))) + '\n');
console.log(`${raw.length} kinds drawn${missing.length ? `; never drawn whole:\n  ${missing.join('\n  ')}` : ''}`);
